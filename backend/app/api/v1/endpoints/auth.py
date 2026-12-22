from typing import Any, Optional
from urllib.parse import urlencode, urlparse

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from jwt import InvalidTokenError
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from starlette.requests import Request
from starlette.responses import RedirectResponse, Response

from app import crud, models, schemas
from app.api.deps import get_current_user
from app.core import security
from app.core.config import settings
from app.core.email import send_email
from app.core.limiter import limiter
from app.core.oauth import google_enabled, oauth
from app.db.session import get_db
from app.models.email_token import EmailToken

router = APIRouter()
COOKIE_NAME = "lattice_refresh"
COOKIE_PATH = f"{settings.API_V1_STR}/auth"


def _browser_mode(request: Request, response: Response) -> str | None:
    """Cookie requests require both an approved Origin and a non-simple header.

    v1 clients can supply their own credentials, but never use ambient cookies.
    """
    response.headers["Cache-Control"] = "no-store"
    mode = request.headers.get("x-lattice-session")
    if mode is None:
        return None
    origin = request.headers.get("origin")
    allowed = settings.allowed_frontend_origins | set(settings.BACKEND_CORS_ORIGINS)
    if mode not in {"browser", "shared"} or not origin or origin not in allowed:
        raise HTTPException(status_code=403, detail="Sign in from the Lattice website.")
    return mode


def _set_cookie(response: Response, raw: str, *, shared: bool) -> None:
    response.set_cookie(
        COOKIE_NAME,
        raw,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite="lax",
        path=COOKIE_PATH,
        max_age=None if shared else settings.REFRESH_TOKEN_EXPIRE_MINUTES * 60,
    )


def _refresh_credential(
    request: Request, mode: str | None, body: schemas.RefreshRequest | None
) -> str | None:
    if mode:
        if body and body.refresh_token:
            raise HTTPException(status_code=400, detail="Use one session method.")
        return request.cookies.get(COOKIE_NAME)
    if not body or not body.refresh_token:
        raise HTTPException(status_code=403, detail="Session credentials required.")
    return body.refresh_token


def _frontend_origin(request: Request) -> str:
    """Resolve the frontend origin to redirect the OAuth handoff to, defending
    against open-redirect (C1). We derive a candidate from the Origin/Referer
    header but honor it ONLY if it is on the allow-list; anything else — including
    an attacker-crafted Referer on the callback — falls back to the trusted
    FRONTEND_URL. OAuth redirects must never depend on an untrusted host."""
    allowed = settings.allowed_frontend_origins

    candidate = request.headers.get("origin")
    if not candidate:
        referer = request.headers.get("referer")
        if referer:
            parsed = urlparse(referer)
            if parsed.scheme and parsed.netloc:
                candidate = f"{parsed.scheme}://{parsed.netloc}"

    if candidate and candidate in allowed:
        return candidate

    return settings.FRONTEND_URL


def _google_redirect_uri() -> str:
    # A proxy changes the request host and scheme. Authlib must receive the
    # registered public URL both when requesting state and when redeeming it.
    uri = settings.GOOGLE_REDIRECT_URI.strip()
    parsed = urlparse(uri)
    if (
        parsed.scheme not in ({"https"} if settings.IS_PRODUCTION else {"http", "https"})
        or not parsed.hostname or parsed.username or parsed.password
        or parsed.query or parsed.fragment
        or parsed.path != f"{settings.API_V1_STR}/auth/google/callback"
    ):
        raise ValueError("Invalid Google redirect configuration.")
    return uri


def _issue_token_pair(
    db: Session, user: models.User, response: Response, mode: str | None,
    *, family_id: Optional[int] = None,
) -> dict[str, str]:
    """Commit rotation and replacement atomically before setting cookies."""
    raw, family = crud.refresh_token.issue(db, user_id=user.id, family_id=family_id)
    pair = {
        "access_token": security.create_access_token(user.id, session_id=family),
        "token_type": "bearer",
    }
    db.commit()
    if mode:
        _set_cookie(response, raw, shared=mode == "shared")
    else:
        pair["refresh_token"] = raw
    return pair


def _maybe_promote_admin(db: Session, user: models.User) -> models.User:
    """Auto-promote to superuser if the account's email is in ADMIN_EMAILS (H11
    bootstrap). Requires a VERIFIED email so an attacker can't privilege-escalate
    by registering an admin address they don't own before the real admin does —
    promotion therefore fires on email-verify-confirm and on the OAuth path (Google
    already vouches for the address), not at unverified password registration. When
    email is unconfigured (no verification possible), use create_superuser.py."""
    if not user.is_verified:
        return user
    if not user.is_superuser and settings.is_admin_email(user.email):
        user.is_superuser = True
        db.add(user)
        db.commit()
        db.refresh(user)
    return user


def _enqueue_verification_email(
    db: Session, user: models.User, background_tasks: BackgroundTasks
) -> None:
    """Mint a fresh verification token and queue the email (H12). Best-effort:
    runs after the response. Missing SMTP records a delivery failure without
    exposing the message or interrupting signup."""
    if not user.email or user.is_guest:
        return
    crud.email_token.invalidate_for_user(
        db, user_id=user.id, purpose=EmailToken.PURPOSE_EMAIL_VERIFY
    )
    raw = crud.email_token.create(
        db,
        user_id=user.id,
        purpose=EmailToken.PURPOSE_EMAIL_VERIFY,
        ttl_minutes=settings.EMAIL_VERIFY_TOKEN_TTL_MINUTES,
    )
    link = f"{settings.FRONTEND_URL}/verify-email"
    background_tasks.add_task(
        send_email,
        user.email,
        "Verify your Lattice email",
        text_body=(
            f"Welcome to Lattice! Open {link} and paste this code:\n\n{raw}\n\n"
            f"It expires in {settings.EMAIL_VERIFY_TOKEN_TTL_MINUTES} minutes. "
            "If you didn't create a Lattice "
            "account, you can ignore this email."
        ),
    )


@router.post("/register", response_model=schemas.TokenPair | schemas.Token)
@limiter.limit(settings.RATE_LIMIT_AUTH)
def register(
    request: Request,
    response: Response,
    *,
    db: Session = Depends(get_db),
    user_in: schemas.UserCreate,
    background_tasks: BackgroundTasks,
    mode: str | None = Depends(_browser_mode),
) -> Any:
    """Create a new account and immediately return a token pair. Also queues a
    verification email (H12)."""
    if crud.user.get_by_email(db, email=user_in.email):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email already exists.",
        )
    try:
        user = crud.user.create(db, obj_in=user_in)
    except IntegrityError:
        # Lost a race on the unique email constraint — degrade to a clean 400.
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email already exists.",
        )
    user = _maybe_promote_admin(db, user)
    _enqueue_verification_email(db, user, background_tasks)
    return _issue_token_pair(db, user, response, mode)


@router.post("/login", response_model=schemas.TokenPair | schemas.Token)
@limiter.limit(settings.RATE_LIMIT_AUTH)
def login(
    request: Request, response: Response, *, db: Session = Depends(get_db),
    credentials: schemas.LoginRequest, mode: str | None = Depends(_browser_mode),
) -> Any:
    """Email + password login (JSON), returns access + refresh tokens."""
    user = crud.user.authenticate(
        db, email=credentials.email, password=credentials.password
    )
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Incorrect email or password",
        )
    return _issue_token_pair(db, user, response, mode)


@router.post("/access-token", response_model=schemas.Token)
@limiter.limit(settings.RATE_LIMIT_AUTH)
def login_access_token(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    form_data: OAuth2PasswordRequestForm = Depends(),
) -> Any:
    """OAuth2-compatible form login (used by the Swagger 'Authorize' button)."""
    user = crud.user.authenticate(
        db, email=form_data.username, password=form_data.password
    )
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Incorrect email or password",
        )
    response.headers["Cache-Control"] = "no-store"
    pair = _issue_token_pair(db, user, response, None)
    return {"access_token": pair["access_token"], "token_type": "bearer"}


@router.post("/refresh", response_model=schemas.TokenPair | schemas.Token)
@limiter.limit(settings.RATE_LIMIT_AUTH)
def refresh_tokens(
    request: Request, response: Response, *, db: Session = Depends(get_db),
    body: schemas.RefreshRequest | None = None, mode: str | None = Depends(_browser_mode),
) -> Any:
    """Rotate a refresh token: validate, revoke the old one, issue a new pair.
    Detects reuse of an already-rotated token and revokes the whole family."""
    invalid = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired refresh token",
    )
    raw = _refresh_credential(request, mode, body)
    if not raw:
        raise invalid
    token_obj = crud.refresh_token.get_by_hash(db, raw_token=raw)
    if token_obj is None:
        raise invalid
    if body and body.expected_user_id and token_obj.user_id != body.expected_user_id:
        raise invalid
    if not crud.refresh_token.consume(db, obj=token_obj):
        raise invalid
    user = crud.user.get(db, id=token_obj.user_id)
    if user is None or not user.is_active:
        raise invalid
    return _issue_token_pair(
        db, user, response, mode, family_id=token_obj.family_id or token_obj.id
    )


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
@limiter.limit(settings.RATE_LIMIT_AUTH)
def logout(
    request: Request, response: Response, *, db: Session = Depends(get_db),
    body: schemas.RefreshRequest | None = None, mode: str | None = Depends(_browser_mode),
) -> None:
    raw = _refresh_credential(request, mode, body)
    if raw:
        obj = crud.refresh_token.get_by_hash(db, raw_token=raw)
        if obj:
            if body and body.expected_user_id and obj.user_id != body.expected_user_id:
                return
            crud.refresh_token.revoke_family(db, family_id=obj.family_id or obj.id)
    if mode:
        response.delete_cookie(
            COOKIE_NAME, path=COOKIE_PATH, httponly=True,
            secure=settings.COOKIE_SECURE, samesite="lax",
        )
        request.session.clear()


@router.post("/guest", response_model=schemas.TokenPair | schemas.Token)
@limiter.limit(settings.RATE_LIMIT_GUEST)
def login_guest(
    request: Request, response: Response, db: Session = Depends(get_db),
    mode: str | None = Depends(_browser_mode),
) -> Any:
    """Create an anonymous guest account so progress can persist before signup."""
    guest = crud.user.create_guest(db)
    return _issue_token_pair(db, guest, response, mode)


@router.post("/upgrade", response_model=schemas.TokenPair | schemas.Token)
@limiter.limit(settings.RATE_LIMIT_AUTH)
def upgrade_guest(
    request: Request, response: Response, background_tasks: BackgroundTasks,
    *,
    db: Session = Depends(get_db),
    body: schemas.GuestUpgradeRequest,
    mode: str | None = Depends(_browser_mode),
    current_user: models.User = Depends(get_current_user),
) -> Any:
    """Convert the current guest into a real account, keeping its saved progress.
    Both the user mutation and token revocation run in the same transaction (M9)."""
    if not current_user.is_guest:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This account is already registered.",
        )
    existing = crud.user.get_by_email(db, email=body.email)
    if existing and existing.id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email already exists.",
        )
    try:
        user = crud.user.upgrade_guest(
            db,
            user=current_user,
            email=body.email,
            password=body.password,
            full_name=body.full_name,
        )
        user = _maybe_promote_admin(db, user)
        # Invalidate the guest's old refresh tokens in the same transaction.
        crud.refresh_token.revoke_all_for_user(db, user_id=user.id)
        db.commit()  # single atomic commit for upgrade + token revoke
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email already exists.",
        )
    _enqueue_verification_email(db, user, background_tasks)
    return _issue_token_pair(db, user, response, mode)


@router.post("/exchange", response_model=schemas.TokenPair | schemas.Token)
@limiter.limit(settings.RATE_LIMIT_AUTH)
def exchange_code(
    request: Request, response: Response, *, db: Session = Depends(get_db),
    body: schemas.ExchangeRequest, mode: str | None = Depends(_browser_mode),
) -> Any:
    """Exchange a short-lived OAuth handoff code for a real token pair, so the
    long-lived refresh token never travels in the redirect URL."""
    invalid = HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired code"
    )
    try:
        payload = security.decode_access_token(body.code)
    except InvalidTokenError:
        raise invalid
    if payload.get("type") != "exchange":
        raise invalid
    subject = payload.get("sub")
    jti = payload.get("jti")
    if not jti or subject is None or not str(subject).isdigit():
        raise invalid
    # Single-use: only the caller that removes the jti may proceed. A replayed
    # code (within its 90s TTL) fails here because the row is already gone.
    if not crud.oauth_exchange.consume(db, jti=jti):
        raise invalid
    user = crud.user.get(db, id=int(subject))
    if user is None or not user.is_active:
        raise invalid
    return _issue_token_pair(db, user, response, mode)


@router.get("/me", response_model=schemas.UserPublic)
def read_users_me(current_user: models.User = Depends(get_current_user)) -> Any:
    return current_user


# ---------------------------------------------------------------------------
# Password reset (C3)
# ---------------------------------------------------------------------------


@router.post(
    "/password-reset/request",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=schemas.MessageResponse,
)
@limiter.limit(settings.RATE_LIMIT_EMAIL)
def password_reset_request(
    request: Request,
    *,
    db: Session = Depends(get_db),
    body: schemas.PasswordResetRequest,
    background_tasks: BackgroundTasks,
) -> Any:
    """Begin a password reset. ALWAYS returns the same 202 regardless of whether
    the address maps to an account (no account enumeration). Only local (password)
    accounts get a link — OAuth-only accounts have no password to reset."""
    generic = schemas.MessageResponse(
        detail="If an account exists for that email, a reset link has been sent."
    )
    user = crud.user.get_by_email(db, email=body.email)
    if user and user.is_active and user.hashed_password:
        # Keep only the newest link live.
        crud.email_token.invalidate_for_user(
            db, user_id=user.id, purpose=EmailToken.PURPOSE_PASSWORD_RESET
        )
        raw = crud.email_token.create(
            db,
            user_id=user.id,
            purpose=EmailToken.PURPOSE_PASSWORD_RESET,
            ttl_minutes=settings.PASSWORD_RESET_TOKEN_TTL_MINUTES,
        )
        link = f"{settings.FRONTEND_URL}/reset-password"
        background_tasks.add_task(
            send_email,
            user.email,
            "Reset your Lattice password",
            text_body=(
                "We received a request to reset your Lattice password.\n\n"
                f"Open {link} and paste this code:\n\n{raw}\n\n"
                f"It expires in {settings.PASSWORD_RESET_TOKEN_TTL_MINUTES} minutes. "
                "If you didn't request this, you can safely ignore this email — "
                "your password won't change."
            ),
        )
    return generic


@router.post(
    "/password-reset/confirm", response_model=schemas.MessageResponse
)
@limiter.limit(settings.RATE_LIMIT_EMAIL)
def password_reset_confirm(
    request: Request,
    *,
    db: Session = Depends(get_db),
    body: schemas.PasswordResetConfirm,
) -> Any:
    """Complete a password reset with a single-use token. Sets the new password
    and revokes every session so a reset logs out all devices (incl. an attacker)."""
    invalid = HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Invalid or expired reset token",
    )
    user_id = crud.email_token.consume(
        db, raw_token=body.token, purpose=EmailToken.PURPOSE_PASSWORD_RESET
    )
    if user_id is None:
        raise invalid
    user = crud.user.get(db, id=user_id)
    if user is None or not user.is_active:
        raise invalid
    crud.user.set_password(db, user=user, password=body.new_password)
    crud.refresh_token.revoke_all_for_user(db, user_id=user.id)
    return schemas.MessageResponse(detail="Your password has been reset. Please sign in.")


# ---------------------------------------------------------------------------
# Email verification (H12)
# ---------------------------------------------------------------------------


@router.post(
    "/verify-email/send",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=schemas.MessageResponse,
)
@limiter.limit(settings.RATE_LIMIT_EMAIL)
def verify_email_send(
    request: Request,
    *,
    db: Session = Depends(get_db),
    background_tasks: BackgroundTasks,
    current_user: models.User = Depends(get_current_user),
) -> Any:
    """(Re)send the current user's verification email."""
    if current_user.is_verified:
        return schemas.MessageResponse(detail="Your email is already verified.")
    if not current_user.email or current_user.is_guest:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This account has no verifiable email address.",
        )
    _enqueue_verification_email(db, current_user, background_tasks)
    return schemas.MessageResponse(detail="Verification email sent.")


def _verify_email(db: Session, token: str) -> bool:
    user_id = crud.email_token.consume(
        db, raw_token=token, purpose=EmailToken.PURPOSE_EMAIL_VERIFY
    )
    ok = False
    if user_id is not None:
        user = crud.user.get(db, id=user_id)
        if user is not None and user.is_active:
            crud.user.mark_verified(db, user=user)
            # Now that the mailbox is proven, honor ADMIN_EMAILS (safe here — the
            # user demonstrably controls the address).
            _maybe_promote_admin(db, user)
            ok = True
    return ok


@router.post("/verify-email/confirm", response_model=schemas.MessageResponse)
@limiter.limit(settings.RATE_LIMIT_AUTH)
def confirm_email_code(
    request: Request, body: schemas.ExchangeRequest, db: Session = Depends(get_db)
) -> schemas.MessageResponse:
    if not _verify_email(db, body.code):
        raise HTTPException(status_code=400, detail="Invalid or expired verification code.")
    return schemas.MessageResponse(detail="Email verified.")


@router.get("/verify-email/confirm")
@limiter.limit(settings.RATE_LIMIT_AUTH)
def verify_email_confirm(
    request: Request, token: str, db: Session = Depends(get_db)
) -> RedirectResponse:
    """Redeem legacy emails during their original expiry window."""
    ok = _verify_email(db, token)
    return RedirectResponse(
        url=f"{settings.FRONTEND_URL}/?verified={'1' if ok else '0'}"
    )


# ---------------------------------------------------------------------------
# Account data export + deletion (C4)
# ---------------------------------------------------------------------------


@router.get("/me/export")
def export_my_data(
    *,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> Any:
    """GDPR data export (C4): a JSON dump of the account plus all learning
    progress (notes, quiz scores, completion, etc.)."""
    progress = crud.progress.get_by_user(db, user_id=current_user.id)
    return {
        "account": {
            "id": current_user.id,
            "email": current_user.email,
            "full_name": current_user.full_name,
            "is_verified": current_user.is_verified,
            "is_guest": current_user.is_guest,
            "oauth_provider": current_user.oauth_provider,
            "created_at": (
                current_user.created_at.isoformat()
                if current_user.created_at
                else None
            ),
        },
        "progress": (
            schemas.UserProgress.model_validate(progress).model_dump(
                by_alias=True, mode="json"
            )
            if progress
            else None
        ),
    }


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
@limiter.limit(settings.RATE_LIMIT_AUTH)
def delete_my_account(
    request: Request,
    *,
    db: Session = Depends(get_db),
    body: schemas.AccountDeleteRequest,
    current_user: models.User = Depends(get_current_user),
) -> None:
    """Account deletion (C4): soft-delete now (deactivate + stamp deleted_at),
    hard-purge after a grace window (out of band). Password accounts must re-enter
    their password; every session is revoked."""
    if current_user.hashed_password:
        if not body.password or not security.verify_password(
            body.password, current_user.hashed_password
        ):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Password is incorrect.",
            )
    crud.user.soft_delete(db, user=current_user)
    crud.refresh_token.revoke_all_for_user(db, user_id=current_user.id)
    return None


# ---------------------------------------------------------------------------
# Google OAuth
# ---------------------------------------------------------------------------


@router.get("/google/status")
def google_status() -> dict[str, bool | str]:
    """Let the browser check its public cookie host, even behind a proxy."""
    if not google_enabled:
        return {"enabled": False}
    try:
        callback = urlparse(_google_redirect_uri())
    except ValueError:
        return {"enabled": False}
    return {"enabled": True, "callback_origin": f"{callback.scheme}://{callback.netloc}"}


@router.get("/google/login")
@limiter.limit(settings.RATE_LIMIT_AUTH)
async def google_login(request: Request, shared: bool = False) -> Response:
    if not google_enabled:
        return _oauth_error_redirect(request, "google_unavailable")
    request.session.clear()
    request.session["google_frontend"] = _frontend_origin(request)
    request.session["google_shared"] = shared
    try:
        redirect: Response = await oauth.google.authorize_redirect(request, _google_redirect_uri())
        return redirect
    except Exception:
        return _oauth_error_redirect(request, "google_unavailable")


@router.get("/google/callback")
@limiter.limit(settings.RATE_LIMIT_AUTH)
async def google_callback(request: Request, db: Session = Depends(get_db)):
    if not google_enabled:
        return _oauth_error_redirect(request, "google_unavailable")
    frontend_origin = request.session.get("google_frontend")
    shared = request.session.get("google_shared") is True
    if frontend_origin not in settings.allowed_frontend_origins:
        return _oauth_error_redirect(request, "google_auth_failed")
    try:
        # Authlib checks OAuth state and the signed OIDC ID token/nonce.
        token = await oauth.google.authorize_access_token(request)
    except Exception:
        return _oauth_error_redirect(request, "google_auth_failed")

    userinfo = token.get("userinfo")
    if not userinfo:
        return _oauth_error_redirect(request, "google_no_userinfo")

    sub = userinfo.get("sub")
    if not isinstance(sub, str) or not sub.strip() or len(sub) > 255:
        return _oauth_error_redirect(request, "google_no_subject")

    # Only trust the email as an identity key if Google marked it verified.
    verified = userinfo.get("email_verified")
    email_verified = verified is True or verified == "true"
    email = userinfo.get("email") if email_verified else None
    if not isinstance(email, str) or not email.strip():
        return _oauth_error_redirect(request, "google_no_userinfo")

    user = crud.user.get_by_oauth(db, provider="google", sub=sub)
    if user is None:
        # A verified address is insufficient proof of ownership of an existing
        # account. Only a previously linked Google subject can resume it.
        if crud.user.get_by_email(db, email=email) is not None:
            return _oauth_error_redirect(request, "account_exists_use_password")
        try:
            user = crud.user.create_oauth_user(
                db,
                email=email,
                provider="google",
                sub=sub,
                full_name=userinfo.get("name"),
                avatar_url=userinfo.get("picture"),
                is_verified=email_verified,
            )
        except IntegrityError:
            # A concurrent registration may have claimed either unique key.
            db.rollback()
            return _oauth_error_redirect(request, "google_auth_failed")
        user = _maybe_promote_admin(db, user)

    if not user.is_active or user.is_guest:
        return _oauth_error_redirect(request, "google_auth_failed")
    request.session.clear()
    response = RedirectResponse(
        url=f"{frontend_origin}/auth/callback", status_code=303,
        headers={"Cache-Control": "no-store", "Referrer-Policy": "no-referrer"},
    )
    raw, _ = crud.refresh_token.issue(db, user_id=user.id)
    db.commit()
    _set_cookie(response, raw, shared=shared)
    return response


def _oauth_error_redirect(request: Request, reason: str) -> RedirectResponse:
    frontend_origin = request.session.get("google_frontend")
    if frontend_origin not in settings.allowed_frontend_origins:
        frontend_origin = settings.FRONTEND_URL
    request.session.clear()
    return RedirectResponse(
        url=f"{frontend_origin}/login?{urlencode({'error': reason})}",
        status_code=303, headers={"Cache-Control": "no-store", "Referrer-Policy": "no-referrer"},
    )

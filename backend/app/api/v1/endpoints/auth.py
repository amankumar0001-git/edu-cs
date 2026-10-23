import secrets
from datetime import timedelta
from typing import Any, Optional
from urllib.parse import urlencode, urlparse

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from jose import JWTError
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from starlette.requests import Request
from starlette.responses import RedirectResponse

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


def _frontend_origin(request: Request) -> str:
    """Resolve the frontend origin to redirect the OAuth handoff to, defending
    against open-redirect (C1). We derive a candidate from the Origin/Referer
    header but honor it ONLY if it is on the allow-list; anything else — including
    an attacker-crafted Referer on the callback — falls back to the trusted
    FRONTEND_URL. The redirect carries the single-use exchange code, so an
    unvalidated origin here would hand that code to the attacker's origin."""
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


def _google_redirect_uri(request: Request) -> str:
    return str(request.url_for("google_callback"))


def _issue_token_pair(
    db: Session, user: models.User, *, family_id: Optional[int] = None
) -> dict:
    """Mint a short-lived access token + a stored, revocable refresh token. Pass
    `family_id` when rotating so the new token stays in the same rotation family."""
    access_token = security.create_access_token(user.id)
    refresh_token = crud.refresh_token.create(
        db, user_id=user.id, family_id=family_id
    )
    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
    }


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
    runs after the response, and send_email is a no-op-that-logs when email is
    unconfigured, so signup never fails on a mail outage."""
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
    # Link goes through the frontend origin, whose /api is proxied to this backend.
    link = f"{settings.FRONTEND_URL}{settings.API_V1_STR}/auth/verify-email/confirm?token={raw}"
    background_tasks.add_task(
        send_email,
        user.email,
        "Verify your Lattice email",
        text_body=(
            "Welcome to Lattice! Confirm your email address to finish setting up "
            "your account:\n\n"
            f"{link}\n\n"
            "This link is valid for 24 hours. If you didn't create a Lattice "
            "account, you can ignore this email."
        ),
    )


@router.post("/register", response_model=schemas.TokenPair)
@limiter.limit(settings.RATE_LIMIT_AUTH)
async def register(
    request: Request,
    *,
    db: Session = Depends(get_db),
    user_in: schemas.UserCreate,
    background_tasks: BackgroundTasks,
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
    return _issue_token_pair(db, user)


@router.post("/login", response_model=schemas.TokenPair)
@limiter.limit(settings.RATE_LIMIT_AUTH)
async def login(
    request: Request, *, db: Session = Depends(get_db), credentials: schemas.LoginRequest
) -> Any:
    """Email + password login (JSON), returns access + refresh tokens."""
    user = crud.user.authenticate(
        db, email=credentials.email, password=credentials.password
    )
    if not user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Incorrect email or password",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Inactive user"
        )
    return _issue_token_pair(db, user)


@router.post("/access-token", response_model=schemas.Token)
@limiter.limit(settings.RATE_LIMIT_AUTH)
def login_access_token(
    request: Request,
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
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    return {
        "access_token": security.create_access_token(
            user.id, expires_delta=access_token_expires
        ),
        "token_type": "bearer",
    }


@router.post("/refresh", response_model=schemas.TokenPair)
@limiter.limit(settings.RATE_LIMIT_AUTH)
async def refresh_tokens(
    request: Request, *, db: Session = Depends(get_db), body: schemas.RefreshRequest
) -> Any:
    """Rotate a refresh token: validate, revoke the old one, issue a new pair.
    Detects reuse of an already-rotated token and revokes the whole family."""
    invalid = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired refresh token",
    )
    token_obj = crud.refresh_token.get_by_hash(db, raw_token=body.refresh_token)
    if token_obj is None:
        raise invalid
    if token_obj.revoked:
        # A revoked token being presented again is a theft/replay signal: an
        # attacker (or a client that kept an old token) is reusing a rotated
        # credential. Revoke every token in the family as a breach response.
        crud.refresh_token.revoke_family(
            db, family_id=token_obj.family_id or token_obj.id
        )
        raise invalid
    if crud.refresh_token.get_valid(db, raw_token=body.refresh_token) is None:
        raise invalid  # expired
    user = crud.user.get(db, id=token_obj.user_id)
    if user is None or not user.is_active:
        raise invalid
    crud.refresh_token.revoke(db, obj=token_obj)
    return _issue_token_pair(
        db, user, family_id=token_obj.family_id or token_obj.id
    )


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(*, db: Session = Depends(get_db), body: schemas.RefreshRequest) -> None:
    """Revoke a refresh token. Idempotent: unknown tokens are a no-op."""
    token_obj = crud.refresh_token.get_valid(db, raw_token=body.refresh_token)
    if token_obj:
        crud.refresh_token.revoke(db, obj=token_obj)
    return None


@router.post("/guest", response_model=schemas.TokenPair)
@limiter.limit(settings.RATE_LIMIT_GUEST)
def login_guest(request: Request, db: Session = Depends(get_db)) -> Any:
    """Create an anonymous guest account so progress can persist before signup."""
    guest = crud.user.create_guest(db)
    return _issue_token_pair(db, guest)


@router.post("/upgrade", response_model=schemas.TokenPair)
async def upgrade_guest(
    *,
    db: Session = Depends(get_db),
    body: schemas.GuestUpgradeRequest,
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
    return _issue_token_pair(db, user)


@router.post("/exchange", response_model=schemas.TokenPair)
def exchange_code(*, db: Session = Depends(get_db), body: schemas.ExchangeRequest) -> Any:
    """Exchange a short-lived OAuth handoff code for a real token pair, so the
    long-lived refresh token never travels in the redirect URL."""
    invalid = HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired code"
    )
    try:
        payload = security.decode_access_token(body.code)
    except JWTError:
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
    return _issue_token_pair(db, user)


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
        link = f"{settings.FRONTEND_URL}/reset-password#token={raw}"
        background_tasks.add_task(
            send_email,
            user.email,
            "Reset your Lattice password",
            text_body=(
                "We received a request to reset your Lattice password.\n\n"
                f"Reset it here (valid for "
                f"{settings.PASSWORD_RESET_TOKEN_TTL_MINUTES} minutes):\n{link}\n\n"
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


@router.get("/verify-email/confirm")
def verify_email_confirm(
    token: str, db: Session = Depends(get_db)
) -> RedirectResponse:
    """Confirm an email from the link. Consumes the single-use token, flips
    is_verified, and redirects back to the app with a status flag."""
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
def delete_my_account(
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


@router.get("/google/login")
async def google_login(request: Request):
    if not google_enabled:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google login is not configured",
        )
    return await oauth.google.authorize_redirect(request, _google_redirect_uri(request))


@router.get("/google/callback")
async def google_callback(request: Request, db: Session = Depends(get_db)):
    if not google_enabled:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google login is not configured",
        )
    try:
        token = await oauth.google.authorize_access_token(request)
    except Exception:
        return _oauth_error_redirect(request, "google_auth_failed")

    userinfo = token.get("userinfo")
    if not userinfo:
        return _oauth_error_redirect(request, "google_no_userinfo")

    sub = userinfo.get("sub")
    if not sub:
        return _oauth_error_redirect(request, "google_no_subject")

    # Only trust the email as an identity key if Google marked it verified.
    email_verified = bool(userinfo.get("email_verified"))
    email = userinfo.get("email") if email_verified else None

    user = crud.user.get_by_oauth(db, provider="google", sub=sub)
    if user is None:
        existing = crud.user.get_by_email(db, email=email) if email else None
        if existing is not None:
            if existing.hashed_password is not None:
                # A password account already owns this email. Never silently link
                # (that would hand this Google login control of that account).
                return _oauth_error_redirect(request, "account_exists_use_password")
            # Safe to link: the existing account is OAuth-only (no password).
            user = crud.user.link_oauth(
                db,
                user=existing,
                provider="google",
                sub=sub,
                avatar_url=userinfo.get("picture"),
            )
        else:
            user = crud.user.create_oauth_user(
                db,
                email=email or f"google-{sub}@roadmap.local",
                provider="google",
                sub=sub,
                full_name=userinfo.get("name"),
                avatar_url=userinfo.get("picture"),
                is_verified=email_verified,
            )
        user = _maybe_promote_admin(db, user)

    # Hand the SPA a short-lived, single-use code instead of the real tokens.
    jti = secrets.token_urlsafe(16)
    crud.oauth_exchange.create(db, jti=jti, user_id=user.id)
    code = security.create_exchange_token(user.id, jti)
    frontend_origin = _frontend_origin(request)
    return RedirectResponse(
        url=f"{frontend_origin}/auth/callback#{urlencode({'code': code})}"
    )


def _oauth_error_redirect(request: Request, reason: str) -> RedirectResponse:
    frontend_origin = _frontend_origin(request)
    return RedirectResponse(
        url=f"{frontend_origin}/login?{urlencode({'error': reason})}"
    )

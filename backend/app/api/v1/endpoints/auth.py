from datetime import timedelta
from typing import Any
from urllib.parse import urlencode, urlparse

from fastapi import APIRouter, Depends, HTTPException, status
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
from app.core.oauth import google_enabled, oauth
from app.db.session import get_db

router = APIRouter()


def _frontend_origin(request: Request) -> str:
    origin = request.headers.get("origin")
    if origin:
        return origin

    referer = request.headers.get("referer")
    if referer:
        parsed = urlparse(referer)
        if parsed.scheme and parsed.netloc:
            return f"{parsed.scheme}://{parsed.netloc}"

    return settings.FRONTEND_URL


def _google_redirect_uri(request: Request) -> str:
    return str(request.url_for("google_callback"))


def _issue_token_pair(db: Session, user: models.User) -> dict:
    """Mint a short-lived access token + a stored, revocable refresh token."""
    access_token = security.create_access_token(user.id)
    refresh_token = crud.refresh_token.create(db, user_id=user.id)
    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
    }


@router.post("/register", response_model=schemas.TokenPair)
def register(*, db: Session = Depends(get_db), user_in: schemas.UserCreate) -> Any:
    """Create a new account and immediately return a token pair."""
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
    return _issue_token_pair(db, user)


@router.post("/login", response_model=schemas.TokenPair)
def login(*, db: Session = Depends(get_db), credentials: schemas.LoginRequest) -> Any:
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
def login_access_token(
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
def refresh_tokens(
    *, db: Session = Depends(get_db), body: schemas.RefreshRequest
) -> Any:
    """Rotate a refresh token: validate, revoke the old one, issue a new pair."""
    token_obj = crud.refresh_token.get_valid(db, raw_token=body.refresh_token)
    if not token_obj:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token",
        )
    user = crud.user.get(db, id=token_obj.user_id)
    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token"
        )
    crud.refresh_token.revoke(db, obj=token_obj)
    return _issue_token_pair(db, user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(*, db: Session = Depends(get_db), body: schemas.RefreshRequest) -> None:
    """Revoke a refresh token. Idempotent: unknown tokens are a no-op."""
    token_obj = crud.refresh_token.get_valid(db, raw_token=body.refresh_token)
    if token_obj:
        crud.refresh_token.revoke(db, obj=token_obj)
    return None


@router.post("/guest", response_model=schemas.TokenPair)
def login_guest(db: Session = Depends(get_db)) -> Any:
    """Create an anonymous guest account so progress can persist before signup."""
    guest = crud.user.create_guest(db)
    return _issue_token_pair(db, guest)


@router.post("/upgrade", response_model=schemas.TokenPair)
def upgrade_guest(
    *,
    db: Session = Depends(get_db),
    body: schemas.GuestUpgradeRequest,
    current_user: models.User = Depends(get_current_user),
) -> Any:
    """Convert the current guest into a real account, keeping its saved progress."""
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
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email already exists.",
        )
    # Invalidate the guest's old refresh tokens; issue a fresh pair.
    crud.refresh_token.revoke_all_for_user(db, user_id=user.id)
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
    if subject is None or not str(subject).isdigit():
        raise invalid
    user = crud.user.get(db, id=int(subject))
    if user is None or not user.is_active:
        raise invalid
    return _issue_token_pair(db, user)


@router.get("/me", response_model=schemas.UserPublic)
def read_users_me(current_user: models.User = Depends(get_current_user)) -> Any:
    return current_user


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

    # Hand the SPA a short-lived, single-use code instead of the real tokens.
    code = security.create_exchange_token(user.id)
    frontend_origin = _frontend_origin(request)
    return RedirectResponse(
        url=f"{frontend_origin}/auth/callback#{urlencode({'code': code})}"
    )


def _oauth_error_redirect(request: Request, reason: str) -> RedirectResponse:
    frontend_origin = _frontend_origin(request)
    return RedirectResponse(
        url=f"{frontend_origin}/login?{urlencode({'error': reason})}"
    )

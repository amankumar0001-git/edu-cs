import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any

import bcrypt
import jwt

from app.core.config import settings

ALGORITHM = "HS256"

# Preserve legacy bcrypt verification. New long passwords use all UTF-8 bytes.
_BCRYPT_MAX_BYTES = 72
_LONG_PASSWORD_TAG = "bcrypt-sha256$"


def _signing_key() -> str:
    if not settings.SECRET_KEY:
        raise RuntimeError("JWT signing key is unavailable")
    return settings.SECRET_KEY


def create_access_token(
    subject: str | int,
    expires_delta: timedelta | None = None,
    *,
    session_id: int | None = None,
) -> str:
    if expires_delta is None:
        expires_delta = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    expire = datetime.now(timezone.utc) + expires_delta
    to_encode: dict[str, Any] = {"exp": expire, "sub": str(subject), "type": "access"}
    if session_id is not None:
        to_encode["sid"] = session_id
    return jwt.encode(to_encode, _signing_key(), algorithm=ALGORITHM)


def decode_access_token(token: str) -> dict[str, Any]:
    return jwt.decode(
        token,
        _signing_key(),
        algorithms=[ALGORITHM],
        options={"require": ["exp", "sub", "type"]},
    )


def create_exchange_token(subject: str | int, jti: str) -> str:
    """Very short-lived, single-use code handed to the SPA after OAuth so the
    long-lived tokens never travel in the redirect URL. Exchanged via /auth/exchange.
    The `jti` is recorded server-side and deleted on consume to enforce single use."""
    expire = datetime.now(timezone.utc) + timedelta(
        seconds=settings.EXCHANGE_TOKEN_EXPIRE_SECONDS
    )
    to_encode = {"exp": expire, "sub": str(subject), "type": "exchange", "jti": jti}
    return jwt.encode(to_encode, _signing_key(), algorithm=ALGORITHM)


def generate_refresh_token() -> str:
    """Return a fresh, high-entropy opaque refresh token (raw, un-hashed)."""
    return secrets.token_urlsafe(48)


def hash_refresh_token(token: str) -> str:
    """SHA-256 of a refresh token for storage/lookup. Safe because the token is
    already high-entropy random (no need for a slow password hash)."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def verify_password(plain_password: str, hashed_password: str) -> bool:
    if not hashed_password:
        return False
    try:
        raw = plain_password.encode("utf-8")
        if hashed_password.startswith(_LONG_PASSWORD_TAG):
            raw = hashlib.sha256(raw).hexdigest().encode("ascii")
            hashed_password = hashed_password.removeprefix(_LONG_PASSWORD_TAG)
        return bcrypt.checkpw(raw[:_BCRYPT_MAX_BYTES], hashed_password.encode("utf-8"))
    except (ValueError, TypeError):
        return False


def get_password_hash(password: str) -> str:
    raw = password.encode("utf-8")
    prefix = ""
    if len(raw) > _BCRYPT_MAX_BYTES:
        prefix = _LONG_PASSWORD_TAG
        raw = hashlib.sha256(raw).hexdigest().encode("ascii")
    return prefix + bcrypt.hashpw(raw, bcrypt.gensalt()).decode("utf-8")

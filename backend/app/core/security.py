import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any, Union

import bcrypt
from jose import jwt

from app.core.config import settings

ALGORITHM = "HS256"

# bcrypt hashes at most the first 72 bytes of a password; longer inputs must be
# truncated by us (bcrypt >= 5 raises instead of truncating silently).
_BCRYPT_MAX_BYTES = 72


def create_access_token(
    subject: Union[str, Any], expires_delta: timedelta = None
) -> str:
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(
            minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES
        )
    to_encode = {"exp": expire, "sub": str(subject), "type": "access"}
    encoded_jwt = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt


def decode_access_token(token: str) -> dict:
    payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[ALGORITHM])
    return payload


def create_exchange_token(subject: Union[str, Any], jti: str) -> str:
    """Very short-lived, single-use code handed to the SPA after OAuth so the
    long-lived tokens never travel in the redirect URL. Exchanged via /auth/exchange.
    The `jti` is recorded server-side and deleted on consume to enforce single use."""
    expire = datetime.now(timezone.utc) + timedelta(
        seconds=settings.EXCHANGE_TOKEN_EXPIRE_SECONDS
    )
    to_encode = {"exp": expire, "sub": str(subject), "type": "exchange", "jti": jti}
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=ALGORITHM)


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
        return bcrypt.checkpw(
            plain_password.encode("utf-8")[:_BCRYPT_MAX_BYTES],
            hashed_password.encode("utf-8"),
        )
    except (ValueError, TypeError):
        return False


def get_password_hash(password: str) -> str:
    return bcrypt.hashpw(
        password.encode("utf-8")[:_BCRYPT_MAX_BYTES], bcrypt.gensalt()
    ).decode("utf-8")

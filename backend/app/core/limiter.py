"""Rate limiting via slowapi.

Uses an in-memory moving-window store in development and a shared Redis store in
production (set ``REDIS_URL``) so limits are correct across multiple workers /
replicas. Auth routes are keyed by client IP; AI routes by authenticated user id
(falling back to IP for safety).
"""
from slowapi import Limiter
from slowapi.util import get_remote_address
from starlette.requests import Request

from app.core import security
from app.core.config import settings


def user_or_ip_key(request: Request) -> str:
    """Key AI limits by authenticated user id (from the bearer token) so one
    abusive account can't be masked behind a shared NAT IP; fall back to IP."""
    auth = request.headers.get("authorization", "")
    if auth.lower().startswith("bearer "):
        token = auth[7:].strip()
        try:
            payload = security.decode_access_token(token)
            sub = payload.get("sub")
            if sub is not None:
                return f"user:{sub}"
        except Exception:
            pass
    return f"ip:{get_remote_address(request)}"


_limiter_kwargs = {
    "key_func": get_remote_address,
    "enabled": settings.RATE_LIMIT_ENABLED,
    # headers_enabled stays off: injecting X-RateLimit-* headers would require a
    # `response: Response` param on every decorated endpoint. The 429 response
    # (with Retry-After) is still emitted by the registered exception handler.
}
if settings.RATE_LIMIT_STORAGE_URI:
    _limiter_kwargs["storage_uri"] = settings.RATE_LIMIT_STORAGE_URI

limiter = Limiter(**_limiter_kwargs)

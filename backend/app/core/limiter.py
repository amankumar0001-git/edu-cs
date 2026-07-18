"""Rate limiting via slowapi.

Uses an in-memory moving-window store in development and a shared Redis store in
production (set ``REDIS_URL``) so limits are correct across multiple workers /
replicas. Auth routes are keyed by client IP; AI routes by authenticated user id
(falling back to IP for safety).

Behind a reverse proxy the socket peer is the proxy, not the visitor, so the
per-IP key would be identical for everyone and the whole site would share one
bucket. When ``TRUST_PROXY_HEADERS`` is on we derive the real client IP from the
proxy-set forwarded headers instead (see ``client_ip``).
"""
from slowapi import Limiter
from slowapi.util import get_remote_address
from starlette.requests import Request

from app.core import security
from app.core.config import Settings, settings


def client_ip(request: Request) -> str:
    """Best-effort real client IP for rate-limit keying.

    Behind a trusted reverse proxy (``TRUST_PROXY_HEADERS=true``) the TCP peer is
    the proxy, so ``request.client.host`` is identical for every visitor — keying
    on it collapses the whole site into a single bucket (the launch-blocking bug
    this fixes). When proxying is trusted we read the proxy-set headers instead:

    * ``X-Real-IP`` — nginx sets this to the connecting client (``$remote_addr``);
      it is unambiguous for a single edge proxy.
    * else the right-most ``X-Forwarded-For`` entry — the hop our own proxy
      appended (nginx uses ``$proxy_add_x_forwarded_for``). The left-most entry is
      client-supplied and spoofable, so we never trust it.

    When proxying is NOT trusted we ignore those (forgeable) headers and key on the
    socket peer via slowapi's ``get_remote_address``.

    Note: this assumes nginx is the edge and its ``$remote_addr`` is the true
    client. When an additional CDN (e.g. Cloudflare) fronts nginx, configure
    nginx's realip module to restore the true client into ``$remote_addr`` so
    ``X-Real-IP`` stays correct — that is an nginx-config concern, not app logic.
    """
    if settings.TRUST_PROXY_HEADERS:
        real_ip = request.headers.get("x-real-ip")
        if real_ip and real_ip.strip():
            return real_ip.strip()
        forwarded = request.headers.get("x-forwarded-for")
        if forwarded and forwarded.strip():
            return forwarded.split(",")[-1].strip()
    return get_remote_address(request)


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
    return f"ip:{client_ip(request)}"


def enforce_shared_store(s: Settings = settings) -> None:
    """Fail closed: in production, rate limiting without a shared store is a silent
    correctness bug — each gunicorn worker keeps its own counters, so the effective
    limit is ``workers ×`` the configured value and is inconsistent per request.
    Require a shared store (``REDIS_URL``) unless the operator explicitly opts into
    per-worker limits with ``RATE_LIMIT_ALLOW_INMEMORY=true`` (e.g. a single-worker
    deploy)."""
    if (
        s.IS_PRODUCTION
        and s.RATE_LIMIT_ENABLED
        and not s.RATE_LIMIT_STORAGE_URI
        and not s.RATE_LIMIT_ALLOW_INMEMORY
    ):
        raise RuntimeError(
            "Rate limiting is enabled in production without a shared store. "
            "Set REDIS_URL so limits are enforced consistently across workers, "
            "or set RATE_LIMIT_ALLOW_INMEMORY=true to accept per-worker limits."
        )


enforce_shared_store()

_limiter_kwargs = {
    "key_func": client_ip,
    "enabled": settings.RATE_LIMIT_ENABLED,
    # headers_enabled stays off: injecting X-RateLimit-* headers would require a
    # `response: Response` param on every decorated endpoint. The 429 response
    # (with Retry-After) is still emitted by the registered exception handler.
}
if settings.RATE_LIMIT_STORAGE_URI:
    _limiter_kwargs["storage_uri"] = settings.RATE_LIMIT_STORAGE_URI

limiter = Limiter(**_limiter_kwargs)

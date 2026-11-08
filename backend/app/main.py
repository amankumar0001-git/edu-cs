from contextlib import asynccontextmanager

import structlog
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from sqlalchemy import text
from starlette.middleware.sessions import SessionMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse

from app.api.v1.api import api_router
from app.core.config import settings
from app.core.limiter import limiter
from app.core.logging import configure_logging
from app.db.session import SessionLocal
from app.middleware.body_size import BodySizeLimitMiddleware
from app.middleware.request_id import RequestIDMiddleware

configure_logging()
logger = structlog.get_logger("app")


def _init_sentry() -> None:
    """Wire Sentry error monitoring (H4) — only when a DSN is configured. The SDK
    is imported lazily so the dependency is optional when Sentry is disabled."""
    if not settings.sentry_enabled:
        return
    try:
        import sentry_sdk
    except ImportError:  # pragma: no cover - only when DSN set but dep missing
        logger.warning("sentry_dsn_set_but_sdk_not_installed")
        return
    sentry_sdk.init(
        dsn=settings.SENTRY_DSN,
        environment=settings.SENTRY_ENVIRONMENT or settings.ENVIRONMENT,
        traces_sample_rate=settings.SENTRY_TRACES_SAMPLE_RATE,
        send_default_pii=False,
    )
    logger.info("sentry_initialized")


# Initialize before the app is built so startup errors are captured too.
_init_sentry()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Start/stop the background maintenance scheduler around the app's lifetime.
    A no-op unless SCHEDULER_ENABLED (so tests/dev never spawn a thread)."""
    from app.services.scheduler import start_scheduler, stop_scheduler

    start_scheduler()
    try:
        yield
    finally:
        stop_scheduler()


app = FastAPI(
    title=settings.PROJECT_NAME,
    # L10: public production deployments should not advertise their complete
    # endpoint schema by default. Local development remains unchanged.
    openapi_url=(f"{settings.API_V1_STR}/openapi.json" if settings.openapi_enabled else None),
    lifespan=lifespan,
)

# Rate limiting (slowapi): per-route decorators live on the endpoints; here we
# register the shared limiter and its 429 handler.
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    """Log the full error (with the request-id bound by the middleware) but never
    leak internals to the client."""
    logger.exception("unhandled_exception", error=str(exc))
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


# Session cookie is required by Authlib to hold the OAuth state/nonce between
# the /google/login redirect and the /google/callback.
app.add_middleware(
    SessionMiddleware,
    secret_key=settings.SESSION_SECRET_KEY,
    same_site="lax",
    https_only=settings.COOKIE_SECURE,  # Secure flag on in non-dev (fail closed)
)

# Set up CORS
if settings.BACKEND_CORS_ORIGINS:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[str(origin) for origin in settings.BACKEND_CORS_ORIGINS],
        allow_origin_regex=settings.BACKEND_CORS_ALLOW_REGEX,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

# Reject oversized request bodies (H2) before they are parsed. Added just inside
# the request-id middleware so the 413 is still correlated in the logs.
app.add_middleware(BodySizeLimitMiddleware)

# Request-id + access logging. Added last so it is the OUTERMOST middleware and
# wraps CORS/session (every log line for a request is correlated by request-id).
app.add_middleware(RequestIDMiddleware)

app.include_router(api_router, prefix=settings.API_V1_STR)


@app.get("/health")
async def health_check():
    """Liveness: the process is up. Cheap and never touches the database."""
    return {"status": "healthy"}


@app.get("/readyz")
def readiness_check():
    """Readiness: the app can serve traffic (database reachable). Returns 503 when
    a dependency is down so orchestrators/load-balancers can gate on it."""
    db_ok = True
    try:
        db = SessionLocal()
        try:
            db.execute(text("SELECT 1"))
        finally:
            db.close()
    except Exception as exc:  # pragma: no cover - exercised via integration
        db_ok = False
        logger.warning("readiness_db_check_failed", error=str(exc))

    payload = {
        "status": "ready" if db_ok else "degraded",
        "database": "ok" if db_ok else "error",
        "ai_configured": bool(settings.GROQ_API_KEY),
        "rate_limit_store": "redis" if settings.RATE_LIMIT_STORAGE_URI else "memory",
        "proxy_trusted": settings.TRUST_PROXY_HEADERS,
    }
    if not db_ok:
        return JSONResponse(status_code=503, content=payload)
    return payload

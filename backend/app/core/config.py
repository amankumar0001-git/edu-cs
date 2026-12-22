import os
import re
import secrets
from pathlib import Path
from typing import Annotated, List, Optional
from urllib.parse import urlparse, urlunparse

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict
from sqlalchemy.engine import URL


def _default_env_files() -> tuple[Path, Path] | None:
    # Tests supply an isolated process environment before importing the app.
    if os.getenv("ENVIRONMENT", "").lower() == "test":
        return None
    backend = Path(__file__).resolve().parents[2]
    # Preserve existing backend-specific overrides. Process variables win.
    return backend.parent / ".env", backend / ".env"


def _coerce_int(value: object) -> int:
    if isinstance(value, int):
        return value
    if isinstance(value, str):
        cleaned = value.strip()
        match = re.match(r"(\d+)", cleaned)
        if match:
            return int(match.group(1))
    return 0


# Values that mean "no real secret has been set" — treated as unset (fail-closed in prod).
_PLACEHOLDER_SECRET_PREFIXES = ("change-me", "changeme", "your-", "replace-me")


def _is_placeholder_secret(value: Optional[str]) -> bool:
    if not value or not value.strip():
        return True
    return value.strip().lower().startswith(_PLACEHOLDER_SECRET_PREFIXES)


class Settings(BaseSettings):
    """Application settings loaded from environment variables / .env file."""

    model_config = SettingsConfigDict(
        env_file=_default_env_files(),
        env_file_encoding="utf-8-sig",
        hide_input_in_errors=True,
        case_sensitive=True,
        extra="ignore",
    )

    # Environment: drives fail-closed security defaults (secure cookies + required secrets in prod).
    ENVIRONMENT: str = "development"

    # API
    API_V1_STR: str = "/api/v1"
    # Keep the interactive API schema available during local development, but
    # do not expose application internals on a public production deployment
    # unless an operator explicitly enables it.
    OPENAPI_ENABLED: bool = False
    # In production these MUST be set to stable, high-entropy values (see the
    # fail-closed validator below). In dev/test a random per-process value is
    # generated automatically. A stable SECRET_KEY keeps JWTs valid across
    # restarts and across multiple workers.
    SECRET_KEY: Optional[str] = Field(default=None, repr=False, exclude=True)
    # Separate secret for the Starlette session cookie (OAuth state) so leaking one
    # signing key doesn't compromise the other.
    SESSION_SECRET_KEY: Optional[str] = Field(default=None, repr=False, exclude=True)
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30  # short-lived; frontend refreshes via refresh token
    REFRESH_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 30  # 30 days
    # OAuth one-time exchange code: very short-lived, single-use handoff to the SPA.
    EXCHANGE_TOKEN_EXPIRE_SECONDS: int = 90

    @property
    def IS_PRODUCTION(self) -> bool:
        """True for any non-dev/test environment (drives fail-closed behavior)."""
        return self.ENVIRONMENT.lower() not in ("development", "dev", "local", "test")

    @property
    def COOKIE_SECURE(self) -> bool:
        """Session-cookie Secure flag — on everywhere except local/dev/test."""
        return self.IS_PRODUCTION

    @property
    def openapi_enabled(self) -> bool:
        """Expose OpenAPI locally; require an explicit production opt-in."""
        return not self.IS_PRODUCTION or self.OPENAPI_ENABLED

    @model_validator(mode="after")
    def _validate_secrets(self) -> "Settings":
        """Fail closed: in production a stable SECRET_KEY/SESSION_SECRET_KEY is
        required. In dev/test, fill any missing secret with a random value so the
        app still boots for local work."""
        for name in ("SECRET_KEY", "SESSION_SECRET_KEY"):
            value = getattr(self, name)
            if _is_placeholder_secret(value):
                if self.IS_PRODUCTION:
                    raise ValueError(
                        f"{name} must be set to a stable, high-entropy value in "
                        f"production (ENVIRONMENT={self.ENVIRONMENT}). Generate one with "
                        f"`python -c \"import secrets; print(secrets.token_urlsafe(48))\"`."
                    )
                setattr(self, name, secrets.token_urlsafe(32))
        return self

    # Server (8010: 8000 is used by another project on this dev machine)
    SERVER_NAME: str = "Lattice API"
    SERVER_HOST: str = "http://localhost"
    SERVER_PORT: int = 8010

    # Project
    PROJECT_NAME: str = "Lattice"

    # CORS — accepts a comma-separated string in the env, or a real list.
    # NoDecode stops pydantic-settings from JSON-parsing the env value so the
    # validator below can split the comma-separated string itself.
    BACKEND_CORS_ORIGINS: Annotated[List[str], NoDecode] = [
        "http://localhost:3002",  # Vite dev server (this project's port)
        "http://127.0.0.1:3002",
        "http://localhost:3000",  # React dev server (legacy)
        "http://localhost:5173",  # Vite default
    ]
    BACKEND_CORS_ALLOW_REGEX: Optional[str] = None

    @field_validator("BACKEND_CORS_ORIGINS", mode="before")
    @classmethod
    def assemble_cors_origins(cls, v: object) -> object:
        if isinstance(v, str) and not v.startswith("["):
            return [origin.strip() for origin in v.split(",") if origin.strip()]
        return v

    # Trust X-Forwarded-* headers (client IP for rate limiting) only behind a
    # known proxy. Off by default; turn on in prod when running behind nginx.
    TRUST_PROXY_HEADERS: bool = False

    # Database
    POSTGRES_SERVER: str = "localhost"
    POSTGRES_PORT: int = 5432
    POSTGRES_USER: str = "postgres"
    POSTGRES_PASSWORD: str = Field(default="", repr=False, exclude=True)
    POSTGRES_DB: str = "roadmap"
    # Optional single-URL override; wins over the POSTGRES_* parts when set.
    DATABASE_URL: Optional[str] = Field(default=None, repr=False, exclude=True)

    @field_validator("POSTGRES_PORT", mode="before")
    @classmethod
    def validate_postgres_port(cls, value: object) -> int:
        coerced = _coerce_int(value)
        return coerced if coerced > 0 else 5432

    def _postgres_parts_url(self) -> str:
        if not self.POSTGRES_PASSWORD:
            raise ValueError("Set POSTGRES_PASSWORD or a valid DATABASE_URL before starting the API.")
        return URL.create(
            "postgresql",
            username=self.POSTGRES_USER,
            password=self.POSTGRES_PASSWORD,
            host=self.POSTGRES_SERVER,
            port=self.POSTGRES_PORT,
            database=self.POSTGRES_DB,
        ).render_as_string(hide_password=False)

    @property
    def SQLALCHEMY_DATABASE_URI(self) -> str:
        """Build the SQLAlchemy database URL from DATABASE_URL (if usable) or the
        POSTGRES_* parts. Accepts managed-Postgres URLs that use the `postgres://`
        scheme or omit an explicit port (psycopg2 defaults to 5432)."""
        if self.DATABASE_URL and self.DATABASE_URL.strip():
            candidate = self.DATABASE_URL.strip()
            try:
                parsed = urlparse(candidate)
            except Exception:
                parsed = None
            # Require at least a scheme + host; port is optional but, when present,
            # must be numeric (accessing .port raises ValueError otherwise).
            if parsed and parsed.scheme and parsed.hostname:
                try:
                    _ = parsed.port
                except ValueError:
                    return self._postgres_parts_url()
                # SQLAlchemy needs the `postgresql` scheme; normalize the common
                # `postgres://` alias used by Heroku/Render/Railway/etc.
                if parsed.scheme == "postgres":
                    parsed = parsed._replace(scheme="postgresql")
                return urlunparse(parsed)
        return self._postgres_parts_url()

    # Redis (rate-limit storage backend; optional). When REDIS_URL is set it is
    # used as slowapi's shared store so limits are correct across workers/replicas.
    REDIS_HOST: str = "localhost"
    REDIS_PORT: int = 6379
    REDIS_DB: int = 0
    REDIS_URL: Optional[str] = Field(default=None, repr=False, exclude=True)

    @property
    def RATE_LIMIT_STORAGE_URI(self) -> Optional[str]:
        """Redis URI for slowapi, or None to use the in-memory (single-process) store."""
        if self.REDIS_URL and self.REDIS_URL.strip():
            return self.REDIS_URL.strip()
        return None

    # Rate limits (slowapi limit strings). Auth is keyed per-IP; AI is keyed per-user.
    RATE_LIMIT_ENABLED: bool = True
    # Allow the in-memory (per-worker) store in production instead of failing
    # closed. Only safe for a single-worker deploy; leave False when running
    # multiple gunicorn workers/replicas (set REDIS_URL instead).
    RATE_LIMIT_ALLOW_INMEMORY: bool = False
    RATE_LIMIT_AUTH: str = "10/minute"
    RATE_LIMIT_GUEST: str = "20/hour"
    RATE_LIMIT_AI: str = "20/minute"
    RATE_LIMIT_QUIZ: str = "8/minute"
    # Email-triggering endpoints (password reset, verification resend) — tight,
    # per-IP, to blunt enumeration + mail-bombing.
    RATE_LIMIT_EMAIL: str = "5/hour"
    # Public full-text search endpoint (M7) — unauthenticated, so bounded
    # per-IP to keep the GIN-indexed query from being hammered.
    RATE_LIMIT_SEARCH: str = "60/minute"

    # Frontend base URL (used by OAuth redirects in Phase 1)
    FRONTEND_URL: str = "http://localhost:3002"

    # OAuth open-redirect defense (C1): the ONLY origins we will redirect the
    # OAuth success/error handoff to. The origin derived from an inbound
    # Origin/Referer header is honored only if it appears here; otherwise we fall
    # back to FRONTEND_URL. Never let an attacker-controlled Referer steer the
    # redirect that carries the exchange code. Comma-separated in the env.
    ALLOWED_FRONTEND_ORIGINS: Annotated[List[str], NoDecode] = []

    @field_validator("ALLOWED_FRONTEND_ORIGINS", mode="before")
    @classmethod
    def assemble_allowed_frontend_origins(cls, v: object) -> object:
        if isinstance(v, str) and not v.startswith("["):
            return [origin.strip() for origin in v.split(",") if origin.strip()]
        return v

    # Emails auto-promoted to superuser on register/OAuth sign-in (H11 admin CMS
    # bootstrap) — lets the first admin exist without shelling into the DB/container.
    # Comma-separated in the env. Compared case-insensitively.
    ADMIN_EMAILS: Annotated[List[str], NoDecode] = []

    @field_validator("ADMIN_EMAILS", mode="before")
    @classmethod
    def assemble_admin_emails(cls, v: object) -> object:
        if isinstance(v, str) and not v.startswith("["):
            return [e.strip() for e in v.split(",") if e.strip()]
        return v

    def is_admin_email(self, email: Optional[str]) -> bool:
        if not email:
            return False
        target = email.strip().lower()
        return any(target == e.strip().lower() for e in self.ADMIN_EMAILS)

    @property
    def allowed_frontend_origins(self) -> set[str]:
        """Normalized allow-list of frontend origins for OAuth redirects. Always
        includes FRONTEND_URL's own origin so the default deploy works with no
        extra config."""
        origins: set[str] = set()
        for raw in [self.FRONTEND_URL, *self.ALLOWED_FRONTEND_ORIGINS]:
            if not raw or not raw.strip():
                continue
            parsed = urlparse(raw.strip())
            if parsed.scheme and parsed.netloc:
                origins.add(f"{parsed.scheme}://{parsed.netloc}")
        return origins

    # Google OAuth (Phase 1; leave client id/secret blank to keep Google disabled)
    GOOGLE_CLIENT_ID: Optional[str] = None
    GOOGLE_CLIENT_SECRET: Optional[str] = Field(default=None, repr=False, exclude=True)
    # Goes through the Vite proxy (frontend origin) so the OAuth state cookie
    # round-trips; must equal the URI registered in the Google Cloud console.
    GOOGLE_REDIRECT_URI: str = "http://localhost:3002/api/v1/auth/google/callback"

    # AI / Groq
    GROQ_API_KEY: str = Field(default="", repr=False, exclude=True)
    GROQ_API_URL: str = "https://api.groq.com/openai/v1/chat/completions"
    # Real, current Groq model. The client's `model` field is ignored unless it is
    # in GROQ_ALLOWED_MODELS; "default" always resolves to GROQ_MODEL.
    # (llama-3.3-70b-versatile / llama-3.1-8b-instant were retired by Groq in
    # 2026 — the free text models are now the gpt-oss and qwen ones below.)
    GROQ_MODEL: str = "openai/gpt-oss-120b"
    GROQ_QUIZ_MODEL: str = "openai/gpt-oss-120b"
    GROQ_MAX_TOKENS: int = 1024
    GROQ_QUIZ_MAX_TOKENS: int = 2048
    GROQ_TIMEOUT: float = 30.0
    # Comma-separated whitelist of client-selectable models (besides "default").
    GROQ_ALLOWED_MODELS: Annotated[List[str], NoDecode] = [
        "openai/gpt-oss-120b",
        "openai/gpt-oss-20b",
        "qwen/qwen3.8-27b",
    ]
    # Max characters accepted in an AI prompt (bounds cost / abuse).
    AI_PROMPT_MAX_CHARS: int = 4000
    # Max questions the AI quiz generator will return per request (bounds cost).
    AI_QUIZ_MAX_QUESTIONS: int = 8

    # Daily AI cost quotas per user (H3). The per-minute RATE_LIMIT_AI caps burst;
    # these cap sustained daily spend. Checked against the day's accumulated totals
    # before each call — over either cap returns 429. Set AI_QUOTA_ENABLED=false to
    # disable (e.g. in tests).
    AI_QUOTA_ENABLED: bool = True
    AI_DAILY_REQ_CAP: int = 200
    AI_DAILY_TOKEN_CAP: int = 200_000

    # Email (SMTP) — password reset (C3) + email verification (H12).
    # Missing SMTP emits a delivery failure without logging the message.
    # Use a test relay to exercise the full recovery flow in development.
    EMAIL_HOST: Optional[str] = None
    EMAIL_PORT: int = 587
    EMAIL_USERNAME: Optional[str] = None
    EMAIL_PASSWORD: Optional[str] = Field(default=None, repr=False, exclude=True)
    EMAIL_FROM: str = "no-reply@lattice.local"
    EMAIL_FROM_NAME: str = "Lattice"
    EMAIL_USE_TLS: bool = True  # STARTTLS (port 587). Set False for implicit-TLS/465 setups.
    EMAIL_TIMEOUT: float = 15.0
    # Single-use token lifetimes.
    PASSWORD_RESET_TOKEN_TTL_MINUTES: int = 60
    EMAIL_VERIFY_TOKEN_TTL_MINUTES: int = 60 * 24  # 24h

    # Curriculum reads are public + near-static: cache them (browser/CDN) and serve
    # ETag revalidation. Correctness is via the content_version-derived ETag; this
    # only bounds how long a client may skip revalidating.
    CURRICULUM_CACHE_MAX_AGE: int = 300

    # Background maintenance jobs (token/guest purge, GDPR hard-purge). Runs
    # in-process via APScheduler when SCHEDULER_ENABLED=true (set in the compose
    # deploy); off by default so tests/dev don't spawn a background thread. The
    # same logic is runnable as a one-shot cron target: `python -m app.services.maintenance`.
    SCHEDULER_ENABLED: bool = False
    MAINTENANCE_INTERVAL_MINUTES: int = 360  # every 6 hours
    # Guest accounts with no activity for this long are garbage-collected.
    GUEST_RETENTION_DAYS: int = 30
    # Opt in after confirming retention. Count UTC calendar days including today.
    AI_USAGE_RETENTION_DAYS: int = Field(default=0, ge=0, le=36500)
    # Soft-deleted accounts (C4) are hard-purged this long after the delete request.
    DELETED_USER_GRACE_DAYS: int = 30

    @property
    def email_enabled(self) -> bool:
        """True when an SMTP host is configured."""
        return bool(self.EMAIL_HOST and self.EMAIL_HOST.strip())

    # Error monitoring (H4). Sentry stays OFF unless SENTRY_DSN is set — with no
    # DSN the SDK is never imported or initialized, so the app runs identically to
    # before. Requires `sentry-sdk[fastapi]` (in requirements.txt) once enabled.
    SENTRY_DSN: Optional[str] = Field(default=None, repr=False, exclude=True)
    # Defaults to ENVIRONMENT when unset (see the property below).
    SENTRY_ENVIRONMENT: Optional[str] = None
    # Performance tracing sample rate (0.0 disables tracing, 1.0 traces all).
    SENTRY_TRACES_SAMPLE_RATE: float = 0.0

    @property
    def sentry_enabled(self) -> bool:
        return bool(self.SENTRY_DSN and self.SENTRY_DSN.strip())

    @field_validator("GROQ_API_KEY")
    @classmethod
    def normalize_provider_key(cls, value: str) -> str:
        return value.strip()

    @field_validator("GROQ_ALLOWED_MODELS", mode="before")
    @classmethod
    def assemble_allowed_models(cls, v: object) -> object:
        if isinstance(v, str) and not v.startswith("["):
            return [m.strip() for m in v.split(",") if m.strip()]
        return v

    def resolve_ai_model(self, requested: Optional[str], *, quiz: bool = False) -> str:
        """Map a client-supplied model to a real, allowed Groq model. Unknown or
        'default' values fall back to the configured model (never trust the client)."""
        base = self.GROQ_QUIZ_MODEL if quiz else self.GROQ_MODEL
        if not requested or requested == "default":
            return base
        return requested if requested in self.GROQ_ALLOWED_MODELS else base


# Global settings instance
settings = Settings()

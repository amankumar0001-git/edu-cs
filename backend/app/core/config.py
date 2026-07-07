import secrets
from pathlib import Path
from typing import Annotated, List, Optional
import re

from pydantic import field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


def _default_env_file() -> Path:
    base_dir = Path(__file__).resolve().parents[2]
    return base_dir / ".env"


def _coerce_int(value: object) -> int:
    if isinstance(value, int):
        return value
    if isinstance(value, str):
        cleaned = value.strip()
        match = re.match(r"(\d+)", cleaned)
        if match:
            return int(match.group(1))
    return 0


class Settings(BaseSettings):
    """Application settings loaded from environment variables / .env file."""

    model_config = SettingsConfigDict(
        env_file=_default_env_file(),
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    # Environment: drives fail-closed security defaults (secure cookies in prod).
    ENVIRONMENT: str = "development"

    # API
    API_V1_STR: str = "/api/v1"
    # Dev fallback only. Set a STABLE SECRET_KEY in .env (or the environment) so
    # JWTs survive process restarts and work across multiple workers.
    SECRET_KEY: str = secrets.token_urlsafe(32)
    # Separate secret for the Starlette session cookie (OAuth state) so leaking one
    # signing key doesn't compromise the other.
    SESSION_SECRET_KEY: str = secrets.token_urlsafe(32)
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30  # short-lived; frontend refreshes via refresh token
    REFRESH_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 30  # 30 days
    # OAuth one-time exchange code: very short-lived, single-use handoff to the SPA.
    EXCHANGE_TOKEN_EXPIRE_SECONDS: int = 90

    @property
    def COOKIE_SECURE(self) -> bool:
        """Session-cookie Secure flag — on everywhere except local/dev/test."""
        return self.ENVIRONMENT.lower() not in ("development", "dev", "local", "test")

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
        "http://localhost:3000",  # React dev server
        "http://localhost:5173",  # Vite dev server
    ]
    BACKEND_CORS_ALLOW_REGEX: Optional[str] = r"https://.*\.vercel\.app"

    @field_validator("BACKEND_CORS_ORIGINS", mode="before")
    @classmethod
    def assemble_cors_origins(cls, v: object) -> object:
        if isinstance(v, str) and not v.startswith("["):
            return [origin.strip() for origin in v.split(",") if origin.strip()]
        return v

    # Database
    POSTGRES_SERVER: str = "localhost"
    POSTGRES_PORT: int = 5432
    POSTGRES_USER: str = "postgres"
    POSTGRES_PASSWORD: str = "postgres"
    POSTGRES_DB: str = "roadmap"
    # Optional single-URL override; wins over the POSTGRES_* parts when set.
    DATABASE_URL: Optional[str] = None

    @field_validator("POSTGRES_PORT", mode="before")
    @classmethod
    def validate_postgres_port(cls, value: object) -> int:
        coerced = _coerce_int(value)
        return coerced if coerced > 0 else 5432

    @property
    def SQLALCHEMY_DATABASE_URI(self) -> str:
        """Build the SQLAlchemy database URL from env or the POSTGRES_* parts."""
        if self.DATABASE_URL:
            candidate = self.DATABASE_URL.strip()
            if candidate:
                try:
                    from urllib.parse import urlparse

                    parsed = urlparse(candidate)
                    if parsed.scheme and parsed.hostname and parsed.port:
                        return candidate
                except Exception:
                    pass
            return (
                f"postgresql://{self.POSTGRES_USER}:{self.POSTGRES_PASSWORD}"
                f"@{self.POSTGRES_SERVER}:{self.POSTGRES_PORT}/{self.POSTGRES_DB}"
            )
        return (
            f"postgresql://{self.POSTGRES_USER}:{self.POSTGRES_PASSWORD}"
            f"@{self.POSTGRES_SERVER}:{self.POSTGRES_PORT}/{self.POSTGRES_DB}"
        )

    # Redis (reserved)
    REDIS_HOST: str = "localhost"
    REDIS_PORT: int = 6379
    REDIS_DB: int = 0

    # Frontend base URL (used by OAuth redirects in Phase 1)
    FRONTEND_URL: str = "http://localhost:3000"

    # Google OAuth (Phase 1; leave client id/secret blank to keep Google disabled)
    GOOGLE_CLIENT_ID: Optional[str] = None
    GOOGLE_CLIENT_SECRET: Optional[str] = None
    # Goes through the Vite proxy (frontend origin) so the OAuth state cookie
    # round-trips; must equal the URI registered in the Google Cloud console.
    GOOGLE_REDIRECT_URI: str = "http://localhost:3000/api/v1/auth/google/callback"

    # AI / Groq
    GROQ_API_KEY: str = ""
    GROQ_API_URL: str = "https://api.groq.com/openai/v1/chat/completions"
    GROQ_DEFAULT_MODEL: str = "llama-3.1-8b-instant"  # Current working model


# Global settings instance
settings = Settings()

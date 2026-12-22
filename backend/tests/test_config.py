from pathlib import Path

import pytest
from pydantic import ValidationError

from app.core.config import Settings


def test_settings_sanitizes_invalid_postgres_port() -> None:
    settings = Settings(_env_file=None, POSTGRES_PORT="5434cls")
    assert settings.POSTGRES_PORT == 5434


def test_settings_falls_back_to_postgres_parts_when_database_url_is_invalid() -> None:
    settings = Settings(
        _env_file=None,
        POSTGRES_SERVER="localhost",
        POSTGRES_PORT="5434",
        POSTGRES_USER="postgres",
        POSTGRES_PASSWORD="postgres",
        POSTGRES_DB="roadmap",
        DATABASE_URL="postgresql://postgres:postgres@localhost:5434cls/roadmap",
    )
    assert settings.SQLALCHEMY_DATABASE_URI == (
        "postgresql://postgres:postgres@localhost:5434/roadmap"
    )


def test_settings_loads_env_file_from_backend_directory() -> None:
    env_path = Path(__file__).resolve().parents[1] / ".env"
    settings = Settings(_env_file=env_path, GROQ_API_KEY="")
    assert settings.GROQ_API_KEY == ""


def test_postgres_scheme_alias_normalized() -> None:
    settings = Settings(_env_file=None, DATABASE_URL="postgres://u:p@host:5432/db")
    assert settings.SQLALCHEMY_DATABASE_URI.startswith("postgresql://")


def test_portless_database_url_accepted() -> None:
    settings = Settings(_env_file=None, DATABASE_URL="postgresql://u:p@host/db")
    assert settings.SQLALCHEMY_DATABASE_URI == "postgresql://u:p@host/db"


def test_production_requires_stable_secrets() -> None:
    with pytest.raises(ValidationError):
        Settings(
            _env_file=None,
            ENVIRONMENT="production",
            SECRET_KEY="",
            SESSION_SECRET_KEY="",
        )


def test_production_rejects_placeholder_secret() -> None:
    with pytest.raises(ValidationError):
        Settings(
            _env_file=None,
            ENVIRONMENT="production",
            SECRET_KEY="change-me-to-a-long-random-string",
            SESSION_SECRET_KEY="a-real-long-random-session-secret-value",
        )


def test_development_autogenerates_missing_secrets() -> None:
    settings = Settings(
        _env_file=None, ENVIRONMENT="development", SECRET_KEY="", SESSION_SECRET_KEY=""
    )
    assert settings.SECRET_KEY and settings.SESSION_SECRET_KEY


def test_openapi_is_hidden_in_production_unless_explicitly_enabled() -> None:
    common = {
        "_env_file": None,
        "ENVIRONMENT": "production",
        "SECRET_KEY": "a-real-long-random-secret-value",
        "SESSION_SECRET_KEY": "a-different-long-random-session-secret-value",
    }
    assert not Settings(**common).openapi_enabled
    assert Settings(**common, OPENAPI_ENABLED=True).openapi_enabled


def test_resolve_ai_model_ignores_untrusted_client_model() -> None:
    settings = Settings(_env_file=None, GROQ_ALLOWED_MODELS=["allowed-test-model"])
    assert settings.resolve_ai_model("default") == settings.GROQ_MODEL
    assert settings.resolve_ai_model("evil-model") == settings.GROQ_MODEL
    assert settings.resolve_ai_model("allowed-test-model") == "allowed-test-model"


def test_allowed_frontend_origins_always_includes_frontend_url() -> None:
    settings = Settings(_env_file=None, FRONTEND_URL="https://app.example.com")
    assert settings.allowed_frontend_origins == {"https://app.example.com"}


def test_allowed_frontend_origins_parses_comma_separated_env() -> None:
    settings = Settings(
        _env_file=None,
        FRONTEND_URL="https://app.example.com",
        ALLOWED_FRONTEND_ORIGINS="https://www.example.com, https://staging.example.com",
    )
    assert settings.allowed_frontend_origins == {
        "https://app.example.com",
        "https://www.example.com",
        "https://staging.example.com",
    }


def test_allowed_frontend_origins_normalizes_to_scheme_and_host() -> None:
    # Paths/queries on a configured value are stripped to a bare origin.
    settings = Settings(
        _env_file=None,
        FRONTEND_URL="https://app.example.com/some/path?x=1",
    )
    assert settings.allowed_frontend_origins == {"https://app.example.com"}

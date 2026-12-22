from pathlib import Path

import pytest
from pydantic import ValidationError
from sqlalchemy.engine import make_url

from app.core.config import Settings, _default_env_files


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


def test_local_settings_precedence(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ENVIRONMENT", "test")
    assert _default_env_files() is None
    monkeypatch.setenv("ENVIRONMENT", "development")
    backend = Path(__file__).resolve().parents[1]
    assert _default_env_files() == (backend.parent / ".env", backend / ".env")
    # Verify precedence using synthetic fixtures without opening either real path.
    root, override = tmp_path / "root.conf", tmp_path / "backend.conf"
    root.write_text("GROQ_API_KEY=sample-root\n", encoding="utf-8-sig")
    override.write_text("GROQ_API_KEY=sample-override\n", encoding="utf-8")
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    assert Settings(_env_file=root).GROQ_API_KEY == "sample-root"
    assert Settings(_env_file=(root, override)).GROQ_API_KEY == "sample-override"
    monkeypatch.setenv("GROQ_API_KEY", "sample-process")
    assert Settings(_env_file=(root, override)).GROQ_API_KEY == "sample-process"
    assert Settings(_env_file=(root, override), GROQ_API_KEY="   ").GROQ_API_KEY == ""


def test_no_default_database_password_and_safe_url_encoding() -> None:
    with pytest.raises(ValueError, match="POSTGRES_PASSWORD"):
        _ = Settings(_env_file=None, DATABASE_URL="", POSTGRES_PASSWORD="").SQLALCHEMY_DATABASE_URI
    password = "example@/?:%#"
    cfg = Settings(_env_file=None, DATABASE_URL="", POSTGRES_PASSWORD=password)
    assert make_url(cfg.SQLALCHEMY_DATABASE_URI).password == password


def test_settings_hide_credentials_from_diagnostics() -> None:
    fields = {
        "GROQ_API_KEY", "GOOGLE_CLIENT_SECRET", "EMAIL_PASSWORD", "DATABASE_URL",
        "POSTGRES_PASSWORD", "SECRET_KEY", "SESSION_SECRET_KEY", "REDIS_URL", "SENTRY_DSN",
    }
    cfg = Settings(_env_file=None, **{key: "private-test-value" for key in fields})
    assert "private-test-value" not in repr(cfg)
    assert fields.isdisjoint(cfg.model_dump())
    with pytest.raises(ValidationError) as error:
        Settings(_env_file=None, GROQ_API_KEY="private-test-value", GROQ_TIMEOUT="invalid")
    assert "private-test-value" not in str(error.value)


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

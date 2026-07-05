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

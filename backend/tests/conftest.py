"""Shared pytest fixtures.

Runs against the real Postgres the app is configured for (JSON columns + Postgres
behaviors differ from SQLite), using a per-test transaction that is rolled back for
isolation. Rate limiting is disabled so repeated auth calls don't hit 429.
"""
import os

# Must be set before app.core.config is imported anywhere.
os.environ.setdefault("ENVIRONMENT", "test")
os.environ.setdefault("RATE_LIMIT_ENABLED", "false")
os.environ.setdefault("SECRET_KEY", "test-secret-key-not-for-prod")
os.environ.setdefault("SESSION_SECRET_KEY", "test-session-secret-not-for-prod")

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import event  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402

from app.core.limiter import limiter  # noqa: E402
from app.db.base import Base  # noqa: E402
from app.db.session import engine as app_engine  # noqa: E402
from app.db.session import get_db
from app.main import app  # noqa: E402

# Belt-and-suspenders in case the env var above was already shadowed.
limiter.enabled = False


@pytest.fixture(scope="session", autouse=True)
def _ensure_schema():
    Base.metadata.create_all(bind=app_engine)
    yield


@pytest.fixture
def db_session():
    """A session bound to a single connection inside an outer transaction that is
    rolled back after the test. A restarting SAVEPOINT lets endpoint code call
    commit() while the data still disappears at the end of the test."""
    connection = app_engine.connect()
    transaction = connection.begin()
    TestingSession = sessionmaker(bind=connection, autoflush=False, autocommit=False)
    session = TestingSession()
    session.begin_nested()

    @event.listens_for(session, "after_transaction_end")
    def _restart_savepoint(sess, trans):
        if trans.nested and not trans._parent.nested:
            sess.begin_nested()

    try:
        yield session
    finally:
        session.close()
        transaction.rollback()
        connection.close()


@pytest.fixture
def client(db_session):
    def _override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()

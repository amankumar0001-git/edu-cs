"""Synthetic browser sessions and proxy-aware Google handoff."""

from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from types import SimpleNamespace
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest
from sqlalchemy.orm import Session
from starlette.responses import RedirectResponse

from app import crud
from app.api.v1.endpoints import auth
from app.core import security
from app.core.config import settings
from app.db.session import engine
from app.models.refresh_token import RefreshToken

ROOT = "/api/v1/auth"


def _browser(shared=False):
    return {"Origin": settings.FRONTEND_URL, "X-Lattice-Session": "shared" if shared else "browser"}


def _signup(client, **kwargs):
    return client.post(
        ROOT + "/register",
        json={"email": f"{uuid4().hex}@example.com", "password": "valid-synthetic-password"},
        **kwargs,
    )


def test_cookie_rotation_and_server_logout(client):
    response = _signup(client, headers=_browser())
    assert response.status_code == 200
    assert "refresh_token" not in response.json()
    assert "no-store" in response.headers["cache-control"]
    cookie = response.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=lax" in cookie
    assert "path=/api/v1/auth" in cookie and "max-age=" in cookie
    first = client.cookies.get(auth.COOKIE_NAME)
    headers = {"Authorization": "Bearer " + response.json()["access_token"]}
    me = client.get(ROOT + "/me", headers=headers)
    assert me.status_code == 200
    # An older tab must never adopt a different account's cookie.
    other = {"expected_user_id": me.json()["id"] + 1}
    assert client.post(ROOT + "/refresh", json=other, headers=_browser()).status_code == 401
    assert client.post(ROOT + "/refresh").status_code == 403
    for origin in ("https://unrelated.example", "null", ""):
        bad = {**_browser(), "Origin": origin}
        assert client.post(ROOT + "/refresh", headers=bad).status_code == 403
        assert client.post(ROOT + "/logout", headers=bad).status_code == 403
    renewed = client.post(ROOT + "/refresh", headers=_browser())
    assert renewed.status_code == 200 and "refresh_token" not in renewed.json()
    assert client.cookies.get(auth.COOKIE_NAME) != first
    assert client.post(ROOT + "/logout", headers=_browser()).status_code == 204
    assert auth.COOKIE_NAME not in client.cookies
    assert client.get(ROOT + "/me", headers=headers).status_code == 401
    assert client.post(ROOT + "/refresh", headers=_browser()).status_code == 401


def test_shared_cookie_and_production_flags(client, monkeypatch):
    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    monkeypatch.setattr(settings, "FRONTEND_URL", "https://school.example")
    response = _signup(client, headers=_browser(shared=True))
    assert response.status_code == 200
    cookie = response.headers["set-cookie"].lower()
    assert "secure" in cookie and "httponly" in cookie
    assert "max-age=" not in cookie and "expires=" not in cookie


def test_concurrent_rotation_has_one_winner_then_replay_blocks_family():
    # A separate connection for each contender exercises PostgreSQL row locks.
    with Session(engine) as db:
        guest = crud.user.create_guest(db)
        user_id = guest.id
        raw, family = crud.refresh_token.issue(db, user_id=user_id)
        db.commit()

    barrier = Barrier(2, timeout=20)

    def rotate():
        with Session(engine) as db:
            barrier.wait()
            obj = crud.refresh_token.get_by_hash(db, raw_token=raw)
            if not crud.refresh_token.consume(db, obj=obj):
                return False
            crud.refresh_token.issue(db, user_id=user_id, family_id=family)
            db.commit()
            return True

    with ThreadPoolExecutor(max_workers=2) as workers:
        assert sorted(workers.map(lambda _: rotate(), range(2))) == [False, True]
    with Session(engine) as db:
        assert db.query(RefreshToken).filter_by(family_id=family).count() == 2
        assert not crud.refresh_token.active_family(db, user_id=user_id, family_id=family)


def test_failed_rotation_rolls_back_revocation():
    with Session(engine) as db:
        guest = crud.user.create_guest(db)
        raw, _ = crud.refresh_token.issue(db, user_id=guest.id)
        db.commit()
        obj = crud.refresh_token.get_by_hash(db, raw_token=raw)
        assert crud.refresh_token.consume(db, obj=obj)
        db.rollback()
        assert not crud.refresh_token.get_by_hash(db, raw_token=raw).revoked


def test_google_uses_public_redirect_and_cookie_only(client, monkeypatch):
    expected = "https://school.example/api/v1/auth/google/callback"
    google = SimpleNamespace(
        authorize_redirect=AsyncMock(return_value=RedirectResponse("https://accounts.example")),
        authorize_access_token=AsyncMock(return_value={"userinfo": {
            "sub": uuid4().hex, "email_verified": True, "email": f"{uuid4().hex}@example.com",
        }}),
    )
    monkeypatch.setattr(auth, "google_enabled", True)
    monkeypatch.setattr(auth, "oauth", SimpleNamespace(google=google))
    monkeypatch.setattr(settings, "GOOGLE_REDIRECT_URI", expected)
    assert client.get(ROOT + "/google/status").json() == {
        "enabled": True, "callback_origin": "https://school.example",
    }
    assert client.get(ROOT + "/google/callback", follow_redirects=False).status_code == 303
    google.authorize_access_token.assert_not_awaited()
    client.get(ROOT + "/google/login", follow_redirects=False)
    assert google.authorize_redirect.await_args.args[1] == expected
    redirect = client.get(ROOT + "/google/callback", follow_redirects=False)
    assert redirect.headers["location"] == settings.FRONTEND_URL + "/auth/callback"
    assert auth.COOKIE_NAME in client.cookies
    assert client.post(ROOT + "/refresh", headers=_browser()).status_code == 200
    # The callback must fail closed even if a provider rejects the state.
    google.authorize_access_token.side_effect = ValueError("state rejected")
    client.get(ROOT + "/google/login", follow_redirects=False)
    rejected = client.get(ROOT + "/google/callback", follow_redirects=False)
    assert rejected.headers["location"].endswith("/login?error=google_auth_failed")


def test_google_unavailable_returns_to_login(client, monkeypatch):
    monkeypatch.setattr(auth, "google_enabled", False)
    assert not client.get(ROOT + "/google/status").json()["enabled"]
    response = client.get(ROOT + "/google/login", follow_redirects=False)
    assert response.headers["location"].endswith("/login?error=google_unavailable")


def test_google_never_links_password_account_or_accepts_unverified_email(client, monkeypatch):
    data = {"email": f"{uuid4().hex}@example.com", "password": "synthetic-fixture"}
    assert client.post(ROOT + "/register", json=data).status_code == 200
    claims = {"sub": uuid4().hex, "email_verified": True, "email": data["email"]}
    google = SimpleNamespace(
        authorize_redirect=AsyncMock(return_value=RedirectResponse("https://accounts.example")),
        authorize_access_token=AsyncMock(return_value={"userinfo": claims}),
    )
    monkeypatch.setattr(auth, "google_enabled", True)
    monkeypatch.setattr(auth, "oauth", SimpleNamespace(google=google))
    monkeypatch.setattr(
        settings, "GOOGLE_REDIRECT_URI", "https://school.example/api/v1/auth/google/callback"
    )

    def sign_in():
        client.get(ROOT + "/google/login", follow_redirects=False)
        return client.get(ROOT + "/google/callback", follow_redirects=False)

    assert sign_in().headers["location"].endswith("/login?error=account_exists_use_password")
    assert auth.COOKIE_NAME not in client.cookies
    assert client.post(ROOT + "/login", json=data).status_code == 200
    claims.update(email=f"{uuid4().hex}@example.com", email_verified="false")
    assert sign_in().headers["location"].endswith("/login?error=google_no_userinfo")
    assert auth.COOKIE_NAME not in client.cookies
    claims.update(email_verified="true")
    assert sign_in().headers["location"].endswith("/auth/callback")
    assert auth.COOKIE_NAME in client.cookies
    assert sign_in().headers["location"].endswith("/auth/callback")


@pytest.mark.parametrize("suffix", ["one", "two"])
def test_new_long_password_uses_every_byte(suffix):
    common = "é" * 40
    hashed = security.get_password_hash(common + suffix)
    assert security.verify_password(common + suffix, hashed)
    assert not security.verify_password(common + "other", hashed)

import secrets

from starlette.requests import Request

from app.api.v1.endpoints.auth import _frontend_origin
from app.core.config import settings


def _email() -> str:
    return f"test-{secrets.token_hex(6)}@example.com"


def _request_with_headers(**headers: str) -> Request:
    raw = [(k.replace("_", "-").encode(), v.encode()) for k, v in headers.items()]
    return Request({"type": "http", "headers": raw})


def test_frontend_origin_rejects_untrusted_referer() -> None:
    # C1: an attacker-controlled Referer on the OAuth callback must NOT steer the
    # redirect that carries the exchange code — we fall back to FRONTEND_URL.
    req = _request_with_headers(referer="https://evil.example.com/attack")
    assert _frontend_origin(req) == settings.FRONTEND_URL


def test_frontend_origin_rejects_untrusted_origin() -> None:
    req = _request_with_headers(origin="https://evil.example.com")
    assert _frontend_origin(req) == settings.FRONTEND_URL


def test_frontend_origin_allows_configured_origin() -> None:
    # FRONTEND_URL's own origin is always on the allow-list.
    allowed = next(iter(settings.allowed_frontend_origins))
    req = _request_with_headers(origin=allowed)
    assert _frontend_origin(req) == allowed


def test_frontend_origin_defaults_when_no_headers() -> None:
    assert _frontend_origin(_request_with_headers()) == settings.FRONTEND_URL


def test_register_login_me(client):
    email = _email()
    r = client.post("/api/v1/auth/register", json={"email": email, "password": "password123"})
    assert r.status_code == 200
    tok = r.json()
    assert tok["access_token"] and tok["refresh_token"]

    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {tok['access_token']}"})
    assert me.status_code == 200
    assert me.json()["email"] == email

    login = client.post("/api/v1/auth/login", json={"email": email, "password": "password123"})
    assert login.status_code == 200


def test_duplicate_register_rejected(client):
    email = _email()
    client.post("/api/v1/auth/register", json={"email": email, "password": "password123"})
    again = client.post("/api/v1/auth/register", json={"email": email, "password": "password123"})
    assert again.status_code == 400


def test_login_wrong_password(client):
    email = _email()
    client.post("/api/v1/auth/register", json={"email": email, "password": "password123"})
    r = client.post("/api/v1/auth/login", json={"email": email, "password": "nope-nope-nope"})
    assert r.status_code == 400


def test_me_requires_auth(client):
    assert client.get("/api/v1/auth/me").status_code == 401


def test_refresh_rotation_and_reuse_detection(client):
    email = _email()
    tok = client.post("/api/v1/auth/register", json={"email": email, "password": "password123"}).json()

    rotated = client.post("/api/v1/auth/refresh", json={"refresh_token": tok["refresh_token"]})
    assert rotated.status_code == 200
    new_pair = rotated.json()

    # Reusing the old (already-rotated) token is rejected...
    reuse = client.post("/api/v1/auth/refresh", json={"refresh_token": tok["refresh_token"]})
    assert reuse.status_code == 401

    # ...and the reuse revokes the whole family, so the new token is dead too.
    after = client.post("/api/v1/auth/refresh", json={"refresh_token": new_pair["refresh_token"]})
    assert after.status_code == 401


def test_guest_and_upgrade_preserves_account(client):
    guest = client.post("/api/v1/auth/guest").json()
    headers = {"Authorization": f"Bearer {guest['access_token']}"}
    me = client.get("/api/v1/auth/me", headers=headers).json()
    assert me["is_guest"] is True
    guest_id = me["id"]

    email = _email()
    upgraded = client.post(
        "/api/v1/auth/upgrade",
        json={"email": email, "password": "password123"},
        headers=headers,
    )
    assert upgraded.status_code == 200
    me2 = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {upgraded.json()['access_token']}"},
    ).json()
    assert me2["is_guest"] is False
    assert me2["email"] == email
    assert me2["id"] == guest_id  # same account id → progress preserved


def test_logout_revokes_refresh(client):
    tok = client.post(
        "/api/v1/auth/register",
        json={"email": _email(), "password": "password123"},
    ).json()
    out = client.post("/api/v1/auth/logout", json={"refresh_token": tok["refresh_token"]})
    assert out.status_code == 204
    # The revoked token can no longer be refreshed.
    assert client.post("/api/v1/auth/refresh", json={"refresh_token": tok["refresh_token"]}).status_code == 401

"""Exercise the existing v1 token wire format across the JWT library upgrade."""
import base64
import hashlib
import hmac
import json
import secrets
import time

import pytest

from app import crud
from app.core import security
from app.core.config import settings


def _legacy_token(claims: dict, key: str) -> str:
    def encode(value: bytes) -> bytes:
        return base64.urlsafe_b64encode(value).rstrip(b"=")

    header = encode(b'{"alg":"HS256","typ":"JWT"}')
    payload = encode(json.dumps(claims, separators=(",", ":")).encode())
    signed = header + b"." + payload
    signature = hmac.digest(key.encode(), signed, hashlib.sha256)
    return (signed + b"." + encode(signature)).decode()


def test_existing_browser_and_oauth_handoff(client, db_session, monkeypatch):
    signing_key = secrets.token_hex(32)
    monkeypatch.setattr(settings, "SECRET_KEY", signing_key)
    user = crud.user.create_guest(db_session)
    claims = {"type": "access", "sub": str(user.id), "exp": int(time.time()) + 120}
    access = _legacy_token(claims, signing_key)
    response = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {access}"})
    assert response.status_code == 200
    assert response.json()["id"] == user.id
    assert client.post("/api/v1/auth/exchange", json={"code": access}).status_code == 400

    jti = secrets.token_hex(16)
    crud.oauth_exchange.create(db_session, jti=jti, user_id=user.id)
    code = _legacy_token({**claims, "type": "exchange", "jti": jti}, signing_key)
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {code}"}).status_code == 401
    issued = client.post("/api/v1/auth/exchange", json={"code": code})
    assert issued.status_code == 200
    assert security.decode_access_token(issued.json()["access_token"])["sub"] == str(user.id)
    assert client.post("/api/v1/auth/exchange", json={"code": code}).status_code == 400


@pytest.mark.parametrize("failure", ["expired", "missing_expiry", "wrong_key", "malformed"])
def test_invalid_session_is_rejected_by_both_routes(client, monkeypatch, failure):
    signing_key = secrets.token_hex(32)
    monkeypatch.setattr(settings, "SECRET_KEY", signing_key)
    claims = {"type": "access", "sub": "1", "exp": int(time.time()) + 120}
    if failure == "expired":
        claims["exp"] = int(time.time()) - 1
    if failure == "missing_expiry":
        del claims["exp"]
    if failure == "wrong_key":
        signing_key = secrets.token_hex(32)
    token = "malformed" if failure == "malformed" else _legacy_token(claims, signing_key)
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}).status_code == 401
    assert client.post("/api/v1/auth/exchange", json={"code": token}).status_code == 400

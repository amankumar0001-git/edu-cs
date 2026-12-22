"""Password reset (C3), email verification (H12), and account deletion/export (C4)."""
import re
import secrets

import pytest


def _email() -> str:
    return f"test-{secrets.token_hex(6)}@example.com"


def _progress_payload() -> dict:
    return {
        "profile": {"goal": "ai-ml", "weeklyHours": 12, "level": "steady"},
        "completedItemIds": ["topic:1"],
        "weakTopicIds": [],
        "notes": {"dsa": "revise"},
        "quizScores": {},
    }


@pytest.fixture
def captured_emails(monkeypatch):
    """Capture outgoing emails (send_email is queued as a background task and runs
    before the TestClient response returns). Each entry: (to, subject, kwargs)."""
    sent: list = []

    def _fake_send(to, subject, **kwargs):
        sent.append((to, subject, kwargs))

    monkeypatch.setattr("app.api.v1.endpoints.auth.send_email", _fake_send)
    return sent


def _token_from_last_email(sent: list) -> str:
    body = sent[-1][2]["text_body"]
    match = re.search(r"paste this code:\n\n([\w-]+)", body)
    assert match, "Missing one-time email code"
    assert "token=" not in body
    return match.group(1)


# --- C3: password reset -----------------------------------------------------


def test_password_reset_full_flow(client, captured_emails):
    email = _email()
    client.post("/api/v1/auth/register", json={"email": email, "password": "password123"})
    captured_emails.clear()  # drop the signup verification email

    r = client.post("/api/v1/auth/password-reset/request", json={"email": email})
    assert r.status_code == 202
    assert len(captured_emails) == 1
    token = _token_from_last_email(captured_emails)

    confirm = client.post(
        "/api/v1/auth/password-reset/confirm",
        json={"token": token, "new_password": "newpassword456"},
    )
    assert confirm.status_code == 200

    # Old password no longer works; new one does.
    assert client.post(
        "/api/v1/auth/login", json={"email": email, "password": "password123"}
    ).status_code == 400
    assert client.post(
        "/api/v1/auth/login", json={"email": email, "password": "newpassword456"}
    ).status_code == 200


def test_password_reset_unknown_email_is_silent(client, captured_emails):
    # No account enumeration: same 202, but no email is actually sent.
    r = client.post(
        "/api/v1/auth/password-reset/request", json={"email": "ghost-" + _email()}
    )
    assert r.status_code == 202
    assert captured_emails == []


def test_password_reset_token_is_single_use(client, captured_emails):
    email = _email()
    client.post("/api/v1/auth/register", json={"email": email, "password": "password123"})
    captured_emails.clear()
    client.post("/api/v1/auth/password-reset/request", json={"email": email})
    token = _token_from_last_email(captured_emails)

    first = client.post(
        "/api/v1/auth/password-reset/confirm",
        json={"token": token, "new_password": "newpassword456"},
    )
    assert first.status_code == 200
    # Replaying the same token fails.
    second = client.post(
        "/api/v1/auth/password-reset/confirm",
        json={"token": token, "new_password": "anotherpass789"},
    )
    assert second.status_code == 400


def test_password_reset_confirm_rejects_garbage_token(client):
    r = client.post(
        "/api/v1/auth/password-reset/confirm",
        json={"token": "not-a-real-token", "new_password": "whateverpass1"},
    )
    assert r.status_code == 400


def test_password_reset_revokes_existing_sessions(client, captured_emails):
    email = _email()
    tok = client.post(
        "/api/v1/auth/register", json={"email": email, "password": "password123"}
    ).json()
    captured_emails.clear()
    client.post("/api/v1/auth/password-reset/request", json={"email": email})
    token = _token_from_last_email(captured_emails)
    client.post(
        "/api/v1/auth/password-reset/confirm",
        json={"token": token, "new_password": "newpassword456"},
    )
    # The pre-reset refresh token is now dead.
    assert client.post(
        "/api/v1/auth/refresh", json={"refresh_token": tok["refresh_token"]}
    ).status_code == 401


# --- H12: email verification ------------------------------------------------


def test_signup_sends_verification_and_confirm_flips_flag(client, captured_emails):
    email = _email()
    tok = client.post(
        "/api/v1/auth/register", json={"email": email, "password": "password123"}
    ).json()
    assert len(captured_emails) == 1  # verification email on signup
    token = _token_from_last_email(captured_emails)

    headers = {"Authorization": f"Bearer {tok['access_token']}"}
    assert client.get("/api/v1/auth/me", headers=headers).json()["is_verified"] is False

    confirm = client.get(
        f"/api/v1/auth/verify-email/confirm?token={token}", follow_redirects=False
    )
    assert confirm.status_code in (302, 307)
    assert "verified=1" in confirm.headers["location"]

    assert client.get("/api/v1/auth/me", headers=headers).json()["is_verified"] is True


def test_verify_email_confirm_bad_token_redirects_failure(client):
    r = client.get(
        "/api/v1/auth/verify-email/confirm?token=bogus", follow_redirects=False
    )
    assert r.status_code in (302, 307)
    assert "verified=0" in r.headers["location"]


def test_verify_pasted_code_is_single_use(client, captured_emails):
    signup = client.post(
        "/api/v1/auth/register", json={"email": _email(), "password": "password123"}
    ).json()
    body = {"code": _token_from_last_email(captured_emails)}
    url = "/api/v1/auth/verify-email/confirm"
    assert client.post(url, json=body).status_code == 200
    assert client.post(url, json=body).status_code == 400
    headers = {"Authorization": f"Bearer {signup['access_token']}"}
    assert client.get("/api/v1/auth/me", headers=headers).json()["is_verified"] is True


def test_verify_email_resend_requires_auth(client):
    assert client.post("/api/v1/auth/verify-email/send").status_code == 401


def test_verify_email_send_noop_when_already_verified(client, captured_emails):
    email = _email()
    tok = client.post(
        "/api/v1/auth/register", json={"email": email, "password": "password123"}
    ).json()
    token = _token_from_last_email(captured_emails)
    client.get(f"/api/v1/auth/verify-email/confirm?token={token}", follow_redirects=False)
    captured_emails.clear()

    headers = {"Authorization": f"Bearer {tok['access_token']}"}
    r = client.post("/api/v1/auth/verify-email/send", headers=headers)
    assert r.status_code == 202
    assert "already verified" in r.json()["detail"].lower()
    assert captured_emails == []  # no new email for an already-verified account


# --- C4: data export + account deletion -------------------------------------


def test_data_export_includes_account_and_progress(client):
    tok = client.post(
        "/api/v1/auth/register", json={"email": _email(), "password": "password123"}
    ).json()
    headers = {"Authorization": f"Bearer {tok['access_token']}"}
    client.post("/api/v1/progress/me", json=_progress_payload(), headers=headers)

    r = client.get("/api/v1/auth/me/export", headers=headers)
    assert r.status_code == 200
    data = r.json()
    assert data["account"]["email"]
    assert data["progress"]["notes"]["dsa"] == "revise"


def test_export_requires_auth(client):
    assert client.get("/api/v1/auth/me/export").status_code == 401


def test_account_deletion_soft_deletes_and_blocks_access(client):
    email = _email()
    tok = client.post(
        "/api/v1/auth/register", json={"email": email, "password": "password123"}
    ).json()
    headers = {"Authorization": f"Bearer {tok['access_token']}"}

    # Wrong password is rejected.
    wrong = client.request(
        "DELETE", "/api/v1/auth/me", json={"password": "wrongpass"}, headers=headers
    )
    assert wrong.status_code == 400

    # Correct password soft-deletes.
    ok = client.request(
        "DELETE", "/api/v1/auth/me", json={"password": "password123"}, headers=headers
    )
    assert ok.status_code == 204

    # Deactivated: token dead, login blocked.
    assert client.get("/api/v1/auth/me", headers=headers).status_code == 401
    assert client.post(
        "/api/v1/auth/login", json={"email": email, "password": "password123"}
    ).status_code == 400

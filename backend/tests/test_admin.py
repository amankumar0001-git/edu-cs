"""Content admin API (H11 / M11 / M12): superuser-gated, id-preserving upsert."""
import secrets

from app.models.user import User


def _email() -> str:
    return f"admin-{secrets.token_hex(6)}@example.com"


def _superuser_headers(client, db_session) -> dict:
    email = _email()
    tok = client.post(
        "/api/v1/auth/register", json={"email": email, "password": "password123"}
    ).json()
    user = db_session.query(User).filter(User.email == email).first()
    user.is_superuser = True
    db_session.add(user)
    db_session.commit()
    return {"Authorization": f"Bearer {tok['access_token']}"}


def test_admin_requires_superuser(client):
    # Unauthenticated -> 401; a normal (guest) user -> 403.
    assert client.get("/api/v1/admin/subjects").status_code == 401
    guest = client.post("/api/v1/auth/guest").json()
    headers = {"Authorization": f"Bearer {guest['access_token']}"}
    assert client.get("/api/v1/admin/subjects", headers=headers).status_code == 403


def test_admin_lists_subjects_with_version(client, db_session):
    headers = _superuser_headers(client, db_session)
    r = client.get("/api/v1/admin/subjects", headers=headers)
    assert r.status_code == 200
    rows = r.json()
    assert rows
    # camelCase, matching every other schema in the API (H11 contract fix).
    assert {"slug", "title", "contentVersion", "chapters", "topics"} <= set(rows[0])


def test_content_version_exposed_in_curriculum_api(client):
    subjects = client.get("/api/v1/curriculum/subjects").json()
    assert "contentVersion" in subjects[0]


def test_upsert_preserves_topic_ids_and_bumps_version(client, db_session):
    headers = _superuser_headers(client, db_session)
    subjects = client.get("/api/v1/curriculum/subjects").json()
    # Pick a subject that actually has a chapter + topic to preserve.
    slug = None
    before = None
    for s in subjects:
        d = client.get(f"/api/v1/curriculum/subjects/{s['slug']}").json()
        if d["chapters"] and d["chapters"][0]["topics"]:
            slug, before = s["slug"], d
            break
    assert slug, "expected at least one seeded subject with a topic"

    chapter = before["chapters"][0]
    topic = chapter["topics"][0]
    kept_topic_id = topic["id"]
    version_before = before["contentVersion"]

    body = {
        "chapters": [
            {
                "title": chapter["title"],
                "topics": [
                    {"title": topic["title"]},  # same title -> same id preserved
                    {"title": "Brand New Topic ZZZ"},  # inserted
                ],
            }
        ]
    }
    r = client.put(f"/api/v1/admin/subjects/{slug}/content", json=body, headers=headers)
    assert r.status_code == 200
    after = r.json()

    assert after["contentVersion"] == version_before + 1
    kept = [t for c in after["chapters"] for t in c["topics"] if t["title"] == topic["title"]]
    assert kept and kept[0]["id"] == kept_topic_id  # id preserved -> progress intact
    titles = [t["title"] for c in after["chapters"] for t in c["topics"]]
    assert "Brand New Topic ZZZ" in titles


def _slug_with_chapters(client):
    for s in client.get("/api/v1/curriculum/subjects").json():
        d = client.get(f"/api/v1/curriculum/subjects/{s['slug']}").json()
        if d["chapters"] and d["chapters"][0]["topics"]:
            return s["slug"], d
    raise AssertionError("expected a seeded subject with a chapter + topic")


def test_put_accepts_camel_case_and_preserves_omitted_tree(client, db_session):
    """(a) camelCase body fields persist (they were snake_case-only before H11's
    CamelModel fix), and (b) a PUT that OMITS chapters must NOT wipe them — the
    partial-PUT-tree-wipe regression (exclude_unset)."""
    headers = _superuser_headers(client, db_session)
    slug, before = _slug_with_chapters(client)
    chapters_before = len(before["chapters"])

    body = {
        "prerequisitesNote": ["Know basic algebra"],
        "aiWorldConnection": ["Used in transformer attention"],
        "practiceFocus": ["Timed drills"],
        "projectIdeas": ["Build a toy version"],
    }
    r = client.put(f"/api/v1/admin/subjects/{slug}/content", json=body, headers=headers)
    assert r.status_code == 200
    after = r.json()
    assert after["prerequisitesNote"] == ["Know basic algebra"]
    assert after["aiWorldConnection"] == ["Used in transformer attention"]
    assert after["practiceFocus"] == ["Timed drills"]
    assert after["projectIdeas"] == ["Build a toy version"]
    # CRITICAL regression: omitting chapters preserves the whole tree.
    assert len(after["chapters"]) == chapters_before


def test_put_rejects_blank_and_duplicate_titles(client, db_session):
    headers = _superuser_headers(client, db_session)
    slug, _ = _slug_with_chapters(client)
    # Blank title -> 422 (schema min_length after strip).
    blank = client.put(
        f"/api/v1/admin/subjects/{slug}/content",
        json={"chapters": [{"title": "   "}]},
        headers=headers,
    )
    assert blank.status_code == 422
    # Duplicate sibling titles -> 422 (natural-key ambiguity would else delete a row).
    dup = client.put(
        f"/api/v1/admin/subjects/{slug}/content",
        json={"chapters": [{"title": "Dup"}, {"title": "Dup"}]},
        headers=headers,
    )
    assert dup.status_code == 422


def test_put_optimistic_concurrency_conflict(client, db_session):
    headers = _superuser_headers(client, db_session)
    slug, _ = _slug_with_chapters(client)
    content = client.get(f"/api/v1/admin/subjects/{slug}/content", headers=headers).json()
    assert "contentVersion" in content
    version = content["contentVersion"]
    # First write with the loaded version succeeds and bumps the version.
    ok = client.put(
        f"/api/v1/admin/subjects/{slug}/content?expected_version={version}",
        json={"description": "first"},
        headers=headers,
    )
    assert ok.status_code == 200
    # Second write with the now-stale version is rejected (no silent clobber).
    stale = client.put(
        f"/api/v1/admin/subjects/{slug}/content?expected_version={version}",
        json={"description": "second"},
        headers=headers,
    )
    assert stale.status_code == 409


def test_upsert_unknown_subject_404(client, db_session):
    headers = _superuser_headers(client, db_session)
    r = client.put(
        "/api/v1/admin/subjects/no-such-subject/content", json={}, headers=headers
    )
    assert r.status_code == 404


def test_get_content_unknown_subject_404(client, db_session):
    headers = _superuser_headers(client, db_session)
    r = client.get(
        "/api/v1/admin/subjects/no-such-subject/content", headers=headers
    )
    assert r.status_code == 404


def test_get_content_requires_superuser(client):
    guest = client.post("/api/v1/auth/guest").json()
    headers = {"Authorization": f"Bearer {guest['access_token']}"}
    slug = client.get("/api/v1/curriculum/subjects").json()[0]["slug"]
    assert (
        client.get(f"/api/v1/admin/subjects/{slug}/content", headers=headers).status_code
        == 403
    )


def test_get_content_round_trips_into_put(client, db_session):
    """GET returns the exact shape PUT accepts (ids included, extra keys ignored
    by the write schema), and re-PUTting the unmodified GET body is a no-op on
    content beyond the version bump — ids stay stable."""
    headers = _superuser_headers(client, db_session)
    subjects = client.get("/api/v1/curriculum/subjects").json()
    slug = None
    for s in subjects:
        d = client.get(f"/api/v1/curriculum/subjects/{s['slug']}").json()
        if d["chapters"] and d["chapters"][0]["topics"]:
            slug = s["slug"]
            break
    assert slug, "expected at least one seeded subject with a topic"

    got = client.get(f"/api/v1/admin/subjects/{slug}/content", headers=headers)
    assert got.status_code == 200
    content = got.json()
    assert content["chapters"] and content["chapters"][0]["topics"]
    first_topic = content["chapters"][0]["topics"][0]
    assert "id" in first_topic and isinstance(first_topic["id"], int)

    version_before = client.get(f"/api/v1/curriculum/subjects/{slug}").json()["contentVersion"]
    put = client.put(
        f"/api/v1/admin/subjects/{slug}/content", json=content, headers=headers
    )
    assert put.status_code == 200
    after = put.json()
    assert after["contentVersion"] == version_before + 1
    # Same topic, same id — nothing was churned by the round-trip.
    kept = [t for c in after["chapters"] for t in c["topics"] if t["title"] == first_topic["title"]]
    assert kept and kept[0]["id"] == first_topic["id"]


def _register(client, email):
    r = client.post(
        "/api/v1/auth/register", json={"email": email, "password": "password123"}
    )
    assert r.status_code == 200
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def _is_superuser(client, headers):
    return client.get("/api/v1/auth/me", headers=headers).json()["is_superuser"]


def _verify_email(client, db_session, email):
    """Drive the real verify-email/confirm flow for an account."""
    from sqlalchemy import func

    from app import crud
    from app.models.email_token import EmailToken

    # Stored email is normalized (domain lowercased), so match case-insensitively.
    user = db_session.query(User).filter(func.lower(User.email) == email.lower()).first()
    raw = crud.email_token.create(
        db_session,
        user_id=user.id,
        purpose=EmailToken.PURPOSE_EMAIL_VERIFY,
        ttl_minutes=60,
    )
    resp = client.get(
        f"/api/v1/auth/verify-email/confirm?token={raw}", follow_redirects=False
    )
    assert resp.status_code in (302, 307)


def test_admin_emails_does_not_promote_before_verification(client, db_session, monkeypatch):
    """Security: registering an ADMIN_EMAILS address must NOT grant superuser until
    the mailbox is proven — otherwise an attacker could squat an admin email."""
    from app.api.v1.endpoints import auth as auth_endpoint

    email = f"boss-{secrets.token_hex(6)}@example.com"
    monkeypatch.setattr(auth_endpoint.settings, "ADMIN_EMAILS", [email])
    headers = _register(client, email)
    assert _is_superuser(client, headers) is False  # unverified → not promoted
    assert client.get("/api/v1/admin/subjects", headers=headers).status_code == 403


def test_admin_emails_promotes_after_verification_case_insensitively(client, db_session, monkeypatch):
    from app.api.v1.endpoints import auth as auth_endpoint

    email = f"Boss-{secrets.token_hex(6)}@Example.com"
    monkeypatch.setattr(auth_endpoint.settings, "ADMIN_EMAILS", [email.lower()])
    headers = _register(client, email)
    assert _is_superuser(client, headers) is False

    _verify_email(client, db_session, email)
    assert _is_superuser(client, headers) is True  # verified + admin → promoted
    assert client.get("/api/v1/admin/subjects", headers=headers).status_code == 200


def test_verifying_a_non_admin_email_does_not_promote(client, db_session, monkeypatch):
    from app.api.v1.endpoints import auth as auth_endpoint

    admin = f"boss-{secrets.token_hex(6)}@example.com"
    monkeypatch.setattr(auth_endpoint.settings, "ADMIN_EMAILS", [admin])
    other = f"nobody-{secrets.token_hex(6)}@example.com"
    headers = _register(client, other)
    _verify_email(client, db_session, other)
    assert _is_superuser(client, headers) is False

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
    assert {"slug", "title", "content_version", "chapters", "topics"} <= set(rows[0])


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


def test_upsert_unknown_subject_404(client, db_session):
    headers = _superuser_headers(client, db_session)
    r = client.put(
        "/api/v1/admin/subjects/no-such-subject/content", json={}, headers=headers
    )
    assert r.status_code == 404

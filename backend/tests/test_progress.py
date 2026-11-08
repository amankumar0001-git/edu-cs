def _guest_headers(client):
    tok = client.post("/api/v1/auth/guest").json()
    return {"Authorization": f"Bearer {tok['access_token']}"}


def _sample_payload():
    return {
        "profile": {"goal": "ai-ml", "weeklyHours": 20, "level": "advanced"},
        "completedItemIds": ["topic:1", "topic:2"],
        "weakTopicIds": ["topic:3"],
        "notes": {"dsa": "revise trees"},
        "quizScores": {"subject:dsa": {"correct": 4, "total": 5, "updatedAt": "2026-07-06T00:00:00Z"}},
        "lastSubjectId": "dsa",
    }


def test_progress_requires_auth(client):
    assert client.get("/api/v1/progress/me").status_code == 401


def test_progress_default_on_first_hydrate(client):
    r = client.get("/api/v1/progress/me", headers=_guest_headers(client))
    assert r.status_code == 200
    body = r.json()
    assert body["completedItemIds"] == []
    assert body["weakTopicIds"] == []
    assert body["profile"]["goal"]  # a default profile is materialized


def test_progress_save_and_rehydrate_roundtrip(client):
    headers = _guest_headers(client)
    saved = client.post("/api/v1/progress/me", json=_sample_payload(), headers=headers)
    assert saved.status_code == 200

    body = client.get("/api/v1/progress/me", headers=headers).json()
    assert set(body["completedItemIds"]) == {"topic:1", "topic:2"}
    assert body["weakTopicIds"] == ["topic:3"]
    assert body["profile"]["goal"] == "ai-ml"
    assert body["profile"]["weeklyHours"] == 20
    assert body["notes"]["dsa"] == "revise trees"
    assert body["lastSubjectId"] == "dsa"
    assert body["quizScores"]["subject:dsa"]["correct"] == 4


def test_progress_reset(client):
    headers = _guest_headers(client)
    client.post("/api/v1/progress/me", json=_sample_payload(), headers=headers)
    reset = client.post("/api/v1/progress/reset", headers=headers)
    assert reset.status_code == 200
    assert reset.json()["completedItemIds"] == []


def test_progress_is_per_user(client):
    a = _guest_headers(client)
    b = _guest_headers(client)
    client.post("/api/v1/progress/me", json=_sample_payload(), headers=a)
    # A different guest sees their own empty progress, not the other user's.
    other = client.get("/api/v1/progress/me", headers=b).json()
    assert other["completedItemIds"] == []


def test_lifecycle_fields_roundtrip(client):
    headers = _guest_headers(client)
    payload = _sample_payload()
    payload["topicStatus"] = {"topic:1": "learning", "topic:2": "mastered"}
    payload["srMeta"] = {
        "topic:1": {"dueAt": "2026-07-10T00:00:00Z", "intervalDays": 3, "ease": 2.5, "reps": 1}
    }
    payload["projects"] = {"dsa#0": {"status": "building", "note": "wip"}}
    assert client.post("/api/v1/progress/me", json=payload, headers=headers).status_code == 200

    body = client.get("/api/v1/progress/me", headers=headers).json()
    assert body["topicStatus"]["topic:2"] == "mastered"
    assert body["srMeta"]["topic:1"]["intervalDays"] == 3
    assert body["projects"]["dsa#0"]["status"] == "building"
    assert body["profile"]["mode"] == "steady"  # default profile.mode present
    assert body["version"] >= 1


def test_patch_merges_maps_without_clobber(client):
    headers = _guest_headers(client)
    client.post(
        "/api/v1/progress/me",
        json={**_sample_payload(), "topicStatus": {"topic:1": "learning"}},
        headers=headers,
    )
    # Patch a DIFFERENT status key — the first must survive the merge.
    r = client.patch(
        "/api/v1/progress/me", json={"topicStatus": {"topic:2": "mastered"}}, headers=headers
    )
    assert r.status_code == 200
    body = client.get("/api/v1/progress/me", headers=headers).json()
    assert body["topicStatus"]["topic:1"] == "learning"
    assert body["topicStatus"]["topic:2"] == "mastered"


def test_post_preserves_omitted_lifecycle_fields(client):
    """A POST that OMITS the newer optional fields must not wipe them (full-replace
    + new-optional-field data-loss trap)."""
    headers = _guest_headers(client)
    client.post(
        "/api/v1/progress/me",
        json={**_sample_payload(), "topicStatus": {"topic:1": "mastered"}, "projects": {"p#0": {"status": "building"}}},
        headers=headers,
    )
    # Legacy/partial client body without topicStatus/projects.
    minimal = {
        "profile": {"goal": "placements", "weeklyHours": 10, "level": "steady"},
        "completedItemIds": ["topic:1"],
        "weakTopicIds": [],
        "notes": {},
        "quizScores": {},
    }
    assert client.post("/api/v1/progress/me", json=minimal, headers=headers).status_code == 200
    body = client.get("/api/v1/progress/me", headers=headers).json()
    assert body["topicStatus"] == {"topic:1": "mastered"}  # preserved, not wiped
    assert body["projects"]["p#0"]["status"] == "building"


def test_patch_can_clear_last_subject_id(client):
    headers = _guest_headers(client)
    client.post("/api/v1/progress/me", json={**_sample_payload(), "lastSubjectId": "dsa"}, headers=headers)
    client.patch("/api/v1/progress/me", json={"lastSubjectId": None}, headers=headers)
    body = client.get("/api/v1/progress/me", headers=headers).json()
    assert body["lastSubjectId"] is None


def test_patch_merges_activity_log_by_max(client):
    """Activity days must survive multi-device merge, taking the higher count."""
    headers = _guest_headers(client)
    client.patch(
        "/api/v1/progress/me",
        json={"activityLog": {"2026-07-06": 3, "2026-07-07": 1}},
        headers=headers,
    )
    client.patch(
        "/api/v1/progress/me",
        json={"activityLog": {"2026-07-07": 5, "2026-07-08": 2}},
        headers=headers,
    )
    body = client.get("/api/v1/progress/me", headers=headers).json()
    assert body["activityLog"] == {"2026-07-06": 3, "2026-07-07": 5, "2026-07-08": 2}


def test_patch_unions_weak_topics_and_bumps_version(client):
    headers = _guest_headers(client)
    client.post(
        "/api/v1/progress/me",
        json={**_sample_payload(), "weakTopicIds": ["topic:3"]},
        headers=headers,
    )
    before = client.get("/api/v1/progress/me", headers=headers).json()["version"]
    client.patch("/api/v1/progress/me", json={"weakTopicIds": ["topic:5"]}, headers=headers)
    body = client.get("/api/v1/progress/me", headers=headers).json()
    assert set(body["weakTopicIds"]) == {"topic:3", "topic:5"}
    assert body["version"] > before


def test_oversized_request_body_rejected_with_413(client):
    """H2: a body over the 512 KB cap is rejected before parsing."""
    oversized = b"a" * (512 * 1024 + 1)
    r = client.post(
        "/api/v1/progress/me",
        content=oversized,
        headers={**_guest_headers(client), "content-type": "application/json"},
    )
    assert r.status_code == 413


def test_progress_notes_value_length_capped(client):
    """H2: a single note over the per-value cap is a 422, not a silent giant write."""
    headers = _guest_headers(client)
    payload = {**_sample_payload(), "notes": {"dsa": "x" * 10_001}}
    r = client.post("/api/v1/progress/me", json=payload, headers=headers)
    assert r.status_code == 422


def test_post_stale_expected_version_conflicts(client):
    """H9: POST with an expected_version that no longer matches is a 409, not a
    last-write-wins clobber."""
    headers = _guest_headers(client)
    first = client.post("/api/v1/progress/me", json=_sample_payload(), headers=headers)
    v = first.json()["version"]

    # Correct expected_version succeeds and bumps the version.
    ok = client.post(
        f"/api/v1/progress/me?expected_version={v}",
        json=_sample_payload(),
        headers=headers,
    )
    assert ok.status_code == 200
    new_version = ok.json()["version"]
    assert new_version > v

    # Re-using the now-stale version is rejected with the authoritative version.
    stale = client.post(
        f"/api/v1/progress/me?expected_version={v}",
        json=_sample_payload(),
        headers=headers,
    )
    assert stale.status_code == 409
    assert stale.json()["detail"]["current_version"] == new_version


def test_patch_stale_expected_version_conflicts(client):
    headers = _guest_headers(client)
    client.post("/api/v1/progress/me", json=_sample_payload(), headers=headers)
    current = client.get("/api/v1/progress/me", headers=headers).json()["version"]
    r = client.patch(
        f"/api/v1/progress/me?expected_version={current + 99}",
        json={"weakTopicIds": ["topic:9"]},
        headers=headers,
    )
    assert r.status_code == 409


def test_write_without_expected_version_stays_last_write_wins(client):
    """H9 is opt-in: omitting expected_version keeps the prior behavior."""
    headers = _guest_headers(client)
    r = client.post("/api/v1/progress/me", json=_sample_payload(), headers=headers)
    assert r.status_code == 200

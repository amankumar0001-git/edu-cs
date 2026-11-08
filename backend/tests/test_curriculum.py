"""Curriculum read endpoints. These rely on the database having been seeded
(python seed_curriculum.py); they assert shape and basic invariants."""


def test_list_tracks(client):
    r = client.get("/api/v1/curriculum/tracks")
    assert r.status_code == 200
    tracks = r.json()
    assert isinstance(tracks, list) and len(tracks) >= 1
    assert "subjects" in tracks[0]


def test_list_subjects(client):
    r = client.get("/api/v1/curriculum/subjects")
    assert r.status_code == 200
    subjects = r.json()
    assert subjects
    first = subjects[0]
    # camelCase contract the frontend depends on
    assert "slug" in first and "topicIds" in first and "trackSlug" in first


def test_subject_detail_and_404(client):
    subjects = client.get("/api/v1/curriculum/subjects").json()
    slug = subjects[0]["slug"]
    detail = client.get(f"/api/v1/curriculum/subjects/{slug}")
    assert detail.status_code == 200
    body = detail.json()
    assert body["slug"] == slug
    assert "chapters" in body and "projectIdeas" in body

    assert client.get("/api/v1/curriculum/subjects/no-such-subject").status_code == 404


def test_graph_shape(client):
    g = client.get("/api/v1/curriculum/graph").json()
    assert "nodes" in g and "edges" in g
    assert len(g["nodes"]) >= 1
    if g["edges"]:
        assert "fromSlug" in g["edges"][0] and "toSlug" in g["edges"][0]


def test_health_and_readyz(client):
    assert client.get("/health").status_code == 200
    ready = client.get("/readyz")
    assert ready.status_code == 200
    assert ready.json()["database"] == "ok"


def test_curriculum_reads_send_cache_headers(client):
    for path in ("/api/v1/curriculum/tracks", "/api/v1/curriculum/subjects",
                 "/api/v1/curriculum/graph"):
        r = client.get(path)
        assert r.status_code == 200
        assert r.headers.get("ETag")
        assert "max-age" in r.headers.get("Cache-Control", "")


def test_matching_etag_returns_304(client):
    first = client.get("/api/v1/curriculum/tracks")
    etag = first.headers["ETag"]
    second = client.get("/api/v1/curriculum/tracks", headers={"If-None-Match": etag})
    assert second.status_code == 304
    assert second.headers["ETag"] == etag
    assert second.content == b""


def test_stale_etag_returns_full_body(client):
    r = client.get("/api/v1/curriculum/tracks", headers={"If-None-Match": '"stale"'})
    assert r.status_code == 200
    assert r.json()


def test_subject_detail_etag_is_slug_scoped(client):
    subjects = client.get("/api/v1/curriculum/subjects").json()
    slug = subjects[0]["slug"]
    r = client.get(f"/api/v1/curriculum/subjects/{slug}")
    etag = r.headers["ETag"]
    # Same subject → 304; a different subject's ETag must not satisfy this one.
    assert client.get(
        f"/api/v1/curriculum/subjects/{slug}", headers={"If-None-Match": etag}
    ).status_code == 304
    if len(subjects) > 1:
        other = client.get(f"/api/v1/curriculum/subjects/{subjects[1]['slug']}")
        assert other.headers["ETag"] != etag


def test_subjects_etag_varies_by_track_filter(client):
    subjects = client.get("/api/v1/curriculum/subjects").json()
    track_slug = subjects[0]["trackSlug"]
    unfiltered = client.get("/api/v1/curriculum/subjects").headers["ETag"]
    filtered = client.get(
        f"/api/v1/curriculum/subjects?track={track_slug}"
    ).headers["ETag"]
    assert unfiltered != filtered
    # A filtered request must not be satisfied by the unfiltered ETag.
    assert client.get(
        f"/api/v1/curriculum/subjects?track={track_slug}",
        headers={"If-None-Match": unfiltered},
    ).status_code == 200

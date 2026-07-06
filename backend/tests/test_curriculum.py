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

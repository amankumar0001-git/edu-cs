"""Synthetic API boundary and student-isolation regressions."""
import pytest
from fastapi.testclient import TestClient
from starlette.applications import Starlette
from starlette.requests import Request
from starlette.responses import JSONResponse
from starlette.routing import Route

from app.middleware.body_size import BodySizeLimitMiddleware


def _student(client):
    result = client.post("/api/v1/auth/guest")
    assert result.status_code == 200
    assert result.headers["cache-control"] == "no-store"
    return {"Authorization": "Bearer " + result.json()["access_token"]}


def test_chunked_limit_measures_bytes_before_handler():
    sizes = []

    async def collect(request: Request):
        sizes.append(len(await request.body()))
        return JSONResponse({"ok": True})

    app = Starlette(routes=[Route("/", collect, methods=["POST"])])
    app.add_middleware(BodySizeLimitMiddleware, max_body_bytes=12)
    with TestClient(app) as client:
        assert client.post("/", content=iter([b"123456", b"123456"])).status_code == 200
        assert client.post("/", content=iter([b"123456", b"1234567"])).status_code == 413
    assert sizes == [12]


def test_private_pages_and_progress_belong_to_one_principal(client):
    path = "/api/v1/progress/me"
    first, second = _student(client), _student(client)
    assert client.patch(path, json={}).status_code == 401
    assert client.get("/api/v1/auth/me/export").status_code == 401
    assert client.get("/api/v1/admin/subjects", headers=second).status_code == 403
    before = client.get(path, headers=first).json()
    saved = client.patch(path, headers=first, json={"notes": {"a": "first-note"}})
    assert saved.status_code == 200
    assert saved.headers["cache-control"] == "no-store"
    assert client.get(path, headers=second).json()["notes"] == {}
    assert "first-note" not in client.get("/api/v1/auth/me/export", headers=second).text
    reset = client.post("/api/v1/progress/reset", headers=first).json()
    assert reset["id"] == before["id"]
    assert reset["version"] > saved.json()["version"]
    stale = client.patch(path, params={"expected_version": saved.json()["version"]},
                         json={"notes": {"a": "old-note"}}, headers=first)
    assert stale.status_code == 409
    assert client.get(path, headers=first).json()["notes"] == {}


@pytest.mark.parametrize("change", [
    {"quizScores": {"a": {"correct": 6, "total": 5, "updatedAt": "2026-01-01"}}},
    {"topicStatus": {"a": "unrecognized"}},
    {"projects": {"a": {"status": "unrecognized"}}},
    {"activityLog": {"2026-02-30": 1}},
    {"profile": {"goal": "research", "weeklyHours": 300, "level": "steady"}},
    {"srMeta": {"a": {"dueAt": "2026-01-01", "reps": -1}}},
])
def test_invalid_change_is_private_and_has_no_side_effect(client, change):
    headers = _student(client)
    path = "/api/v1/progress/me"
    response = client.patch(path, headers=headers, json={**change, "notes": {"a": "local-note"}})
    assert response.status_code == 422
    assert "local-note" not in response.text
    assert all("input" not in err for err in response.json()["detail"])
    assert client.get(path, headers=headers).json()["version"] == 0


def test_multiple_small_patches_cannot_exceed_document_limit(client):
    headers = _student(client)
    path = "/api/v1/progress/me"
    notes = {str(i): "x" for i in range(1000)}
    saved = client.patch(path, headers=headers, json={"notes": notes})
    assert saved.status_code == 200
    assert client.patch(path, headers=headers, json={"notes": {"extra": "y"}}).status_code == 413
    assert client.get(path, headers=headers).json()["notes"] == notes


def test_health_and_exact_origin_preflight(client):
    assert client.get("/api/health").json() == {"status": "healthy"}
    headers = {"Origin": "https://unlisted.example.test",
               "Access-Control-Request-Method": "POST",
               "Access-Control-Request-Headers": "X-Lattice-Session,Content-Type"}
    response = client.options("/api/v1/auth/refresh", headers=headers)
    assert "access-control-allow-origin" not in response.headers

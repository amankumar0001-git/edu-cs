"""AI tutor endpoint: auth-gated, model resolved server-side, upstream errors
not leaked. Groq is mocked by monkeypatching call_groq_chat."""
from types import SimpleNamespace

import httpx

from app.api.v1.endpoints import ai as ai_endpoint


def _guest_headers(client):
    tok = client.post("/api/v1/auth/guest").json()
    return {"Authorization": f"Bearer {tok['access_token']}"}


def test_ai_requires_auth(client):
    assert client.post("/api/v1/ai/generate", json={"prompt": "hi"}).status_code == 401


def test_ai_generate_resolves_model_and_injects_system_prompt(client, monkeypatch):
    monkeypatch.setattr(ai_endpoint.settings, "GROQ_API_KEY", "test-key")
    seen = {}

    async def fake_call(messages, *, model, max_tokens, **extra):
        seen["model"] = model
        seen["max_tokens"] = max_tokens
        seen["roles"] = [m["role"] for m in messages]
        return {"choices": [{"message": {"content": "Hi from test"}}]}

    monkeypatch.setattr(ai_endpoint, "call_groq_chat", fake_call)

    r = client.post(
        "/api/v1/ai/generate",
        json={"prompt": "explain recursion", "model": "default"},
        headers=_guest_headers(client),
    )
    assert r.status_code == 200
    assert r.json()["response"] == "Hi from test"
    # 'default' must resolve to a real Groq model (not the literal 'default').
    assert seen["model"] == ai_endpoint.settings.GROQ_MODEL
    assert seen["model"] != "default"
    assert seen["roles"][0] == "system"  # server-side system prompt injected
    assert seen["max_tokens"] == ai_endpoint.settings.GROQ_MAX_TOKENS


def test_ai_rejects_arbitrary_client_model(client, monkeypatch):
    monkeypatch.setattr(ai_endpoint.settings, "GROQ_API_KEY", "test-key")
    seen = {}

    async def fake_call(messages, *, model, max_tokens, **extra):
        seen["model"] = model
        return {"choices": [{"message": {"content": "ok"}}]}

    monkeypatch.setattr(ai_endpoint, "call_groq_chat", fake_call)
    client.post(
        "/api/v1/ai/generate",
        json={"prompt": "hi", "model": "evil-unlisted-model"},
        headers=_guest_headers(client),
    )
    assert seen["model"] == ai_endpoint.settings.GROQ_MODEL  # fell back, not the client's


def test_ai_not_configured_returns_503(client, monkeypatch):
    monkeypatch.setattr(ai_endpoint.settings, "GROQ_API_KEY", "")
    r = client.post("/api/v1/ai/generate", json={"prompt": "hi"}, headers=_guest_headers(client))
    assert r.status_code == 503


def test_ai_upstream_error_text_not_leaked(client, monkeypatch):
    monkeypatch.setattr(ai_endpoint.settings, "GROQ_API_KEY", "bad-key")

    async def fake_call(messages, *, model, max_tokens, **extra):
        response = SimpleNamespace(
            status_code=401, text='{"error":{"message":"Invalid API Key"}}'
        )
        raise httpx.HTTPStatusError(
            "401", request=SimpleNamespace(method="POST", url="x"), response=response
        )

    monkeypatch.setattr(ai_endpoint, "call_groq_chat", fake_call)
    r = client.post("/api/v1/ai/generate", json={"prompt": "hi"}, headers=_guest_headers(client))
    assert r.status_code == 503
    assert "Invalid API Key" not in r.text  # provider detail must not reach the client


def test_ai_prompt_length_capped(client, monkeypatch):
    monkeypatch.setattr(ai_endpoint.settings, "GROQ_API_KEY", "test-key")
    too_long = "x" * (ai_endpoint.settings.AI_PROMPT_MAX_CHARS + 1)
    r = client.post("/api/v1/ai/generate", json={"prompt": too_long}, headers=_guest_headers(client))
    assert r.status_code == 422


def test_quiz_requires_auth(client):
    assert client.post("/api/v1/ai/quiz", json={"subject": "Sorting"}).status_code == 401


def test_quiz_validates_and_drops_malformed_questions(client, monkeypatch):
    import json as _json

    monkeypatch.setattr(ai_endpoint.settings, "GROQ_API_KEY", "test-key")
    monkeypatch.setattr(ai_endpoint.settings, "AI_QUOTA_ENABLED", False)
    payload = {
        "questions": [
            {"question": "Q1", "options": ["a", "b", "c", "d"], "correctIndex": 1, "explanation": "e1"},
            {"question": "Q2", "options": ["a", "b", "c", "d"], "correctIndex": 0, "explanation": "e2"},
            {"question": "bad-3-options", "options": ["a", "b", "c"], "correctIndex": 0, "explanation": "x"},
            {"question": "bad-index", "options": ["a", "b", "c", "d"], "correctIndex": 9, "explanation": "x"},
            {"question": "Q3", "options": ["a", "b", "c", "d"], "correctIndex": 3, "explanation": "e3"},
        ]
    }

    async def fake_call(messages, *, model, max_tokens, **extra):
        assert extra.get("response_format") == {"type": "json_object"}
        assert model == ai_endpoint.settings.GROQ_QUIZ_MODEL  # quiz model resolved
        # Wrapped in a markdown fence to exercise defensive extraction.
        return {"choices": [{"message": {"content": "```json\n" + _json.dumps(payload) + "\n```"}}]}

    monkeypatch.setattr(ai_endpoint, "call_groq_chat", fake_call)
    r = client.post(
        "/api/v1/ai/quiz",
        json={"subject": "Sorting algorithms", "count": 3},
        headers=_guest_headers(client),
    )
    assert r.status_code == 200
    qs = r.json()["questions"]
    assert len(qs) == 3  # the two malformed questions were dropped
    assert all(len(q["options"]) == 4 and 0 <= q["correctIndex"] <= 3 for q in qs)


def test_quiz_rejects_oversized_inputs(client, monkeypatch):
    monkeypatch.setattr(ai_endpoint.settings, "GROQ_API_KEY", "test-key")
    headers = _guest_headers(client)
    # Per-topic cap (120), topics-list cap (20), and difficulty cap (100).
    assert client.post("/api/v1/ai/quiz", json={"subject": "X", "topics": ["y" * 200]}, headers=headers).status_code == 422
    assert client.post("/api/v1/ai/quiz", json={"subject": "X", "topics": [str(i) for i in range(25)]}, headers=headers).status_code == 422
    assert client.post("/api/v1/ai/quiz", json={"subject": "X", "difficulty": "z" * 200}, headers=headers).status_code == 422


def test_quiz_502_when_no_valid_questions(client, monkeypatch):
    monkeypatch.setattr(ai_endpoint.settings, "GROQ_API_KEY", "test-key")
    monkeypatch.setattr(ai_endpoint.settings, "AI_QUOTA_ENABLED", False)

    async def fake_call(messages, *, model, max_tokens, **extra):
        return {"choices": [{"message": {"content": "not json at all"}}]}

    monkeypatch.setattr(ai_endpoint, "call_groq_chat", fake_call)
    r = client.post(
        "/api/v1/ai/quiz", json={"subject": "X"}, headers=_guest_headers(client)
    )
    assert r.status_code == 502


def _stub_groq(monkeypatch, *, prompt_tokens=5, completion_tokens=7):
    monkeypatch.setattr(ai_endpoint.settings, "GROQ_API_KEY", "test-key")
    monkeypatch.setattr(ai_endpoint.settings, "AI_QUOTA_ENABLED", True)

    async def fake_call(messages, *, model, max_tokens, **extra):
        return {
            "choices": [{"message": {"content": "ok"}}],
            "usage": {"prompt_tokens": prompt_tokens, "completion_tokens": completion_tokens},
        }

    monkeypatch.setattr(ai_endpoint, "call_groq_chat", fake_call)


def test_ai_daily_request_quota_returns_429(client, monkeypatch):
    """H3: request count accumulates across calls (upsert) and 429s at the cap."""
    _stub_groq(monkeypatch)
    monkeypatch.setattr(ai_endpoint.settings, "AI_DAILY_REQ_CAP", 2)
    monkeypatch.setattr(ai_endpoint.settings, "AI_DAILY_TOKEN_CAP", 10**9)
    headers = _guest_headers(client)

    # Two calls accumulate (insert then ON CONFLICT DO UPDATE); the third is over.
    assert client.post("/api/v1/ai/generate", json={"prompt": "hi"}, headers=headers).status_code == 200
    assert client.post("/api/v1/ai/generate", json={"prompt": "hi"}, headers=headers).status_code == 200
    over = client.post("/api/v1/ai/generate", json={"prompt": "hi"}, headers=headers)
    assert over.status_code == 429
    assert "retry-after" in {k.lower() for k in over.headers}


def test_ai_daily_token_quota_returns_429(client, monkeypatch):
    """H3: the token cap trips independently of the request cap."""
    _stub_groq(monkeypatch, prompt_tokens=60, completion_tokens=60)  # 120 tokens/call
    monkeypatch.setattr(ai_endpoint.settings, "AI_DAILY_REQ_CAP", 10**9)
    monkeypatch.setattr(ai_endpoint.settings, "AI_DAILY_TOKEN_CAP", 100)
    headers = _guest_headers(client)

    assert client.post("/api/v1/ai/generate", json={"prompt": "hi"}, headers=headers).status_code == 200
    over = client.post("/api/v1/ai/generate", json={"prompt": "hi"}, headers=headers)
    assert over.status_code == 429


def test_ai_quota_disabled_never_429s(client, monkeypatch):
    _stub_groq(monkeypatch)
    monkeypatch.setattr(ai_endpoint.settings, "AI_QUOTA_ENABLED", False)
    monkeypatch.setattr(ai_endpoint.settings, "AI_DAILY_REQ_CAP", 1)
    headers = _guest_headers(client)
    assert client.post("/api/v1/ai/generate", json={"prompt": "hi"}, headers=headers).status_code == 200
    assert client.post("/api/v1/ai/generate", json={"prompt": "hi"}, headers=headers).status_code == 200

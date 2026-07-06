import asyncio
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from app.api.v1.endpoints.ai import AIRequest, generate_ai_response
from app.api.v1.endpoints import ai as ai_endpoint


class DummyClient:
    def __init__(self, *args, **kwargs):
        self.kwargs = kwargs

    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc, tb):
        return False

    async def post(self, url, json=None, headers=None):
        assert url == ai_endpoint.settings.GROQ_API_URL
        assert headers["Authorization"].startswith("Bearer ")
        assert json["messages"][0]["role"] == "user"
        assert json["messages"][0]["content"] == "Hello"
        return SimpleNamespace(
            raise_for_status=lambda: None,
            json=lambda: {"choices": [{"message": {"content": "Hi from test"}}]},
        )


class UnauthorizedClient:
    def __init__(self, *args, **kwargs):
        self.kwargs = kwargs

    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc, tb):
        return False

    async def post(self, url, json=None, headers=None):
        response = SimpleNamespace(
            status_code=401,
            text='{"error":{"message":"Invalid API Key"}}',
            json=lambda: {"error": {"message": "Invalid API Key"}},
        )
        raise ai_endpoint.httpx.HTTPStatusError(
            "401 Unauthorized",
            request=SimpleNamespace(method="POST", url=url),
            response=response,
        )


def test_generate_ai_response_uses_groq_chat_format(monkeypatch):
    monkeypatch.setattr(ai_endpoint.settings, "GROQ_API_KEY", "test-key")
    monkeypatch.setattr(ai_endpoint.httpx, "AsyncClient", DummyClient)

    result = asyncio.run(generate_ai_response(AIRequest(prompt="Hello", model="default")))

    assert result.response == "Hi from test"


def test_generate_ai_response_raises_for_invalid_key(monkeypatch):
    monkeypatch.setattr(ai_endpoint.settings, "GROQ_API_KEY", "bad-key")
    monkeypatch.setattr(ai_endpoint.httpx, "AsyncClient", UnauthorizedClient)

    with pytest.raises(HTTPException) as exc_info:
        asyncio.run(generate_ai_response(AIRequest(prompt="Hello", model="default")))

    assert exc_info.value.status_code == 503
    assert "configured Groq API key" in str(exc_info.value.detail)

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
import httpx

from app.core.config import settings


def _provider_error_message(response: httpx.Response) -> str:
    try:
        payload = response.json()
    except Exception:
        payload = {}
    error = payload.get("error") if isinstance(payload, dict) else None
    if isinstance(error, dict):
        msg = error.get("message")
        if msg:
            return str(msg)
    return response.text or "AI service request failed"

router = APIRouter()

class AIRequest(BaseModel):
    prompt: str
    model: str = "default"

class AIResponse(BaseModel):
    response: str

@router.post("/generate", response_model=AIResponse)
async def generate_ai_response(request: AIRequest):
    if not settings.GROQ_API_KEY:
        raise HTTPException(
            status_code=503, detail="AI service not configured (set GROQ_API_KEY)"
        )

    # Use the configured default model if the client sends 'default'
    model = request.model if request.model != "default" else settings.GROQ_DEFAULT_MODEL
    
    payload = {
        "model": model,
        "messages": [{"role": "user", "content": request.prompt}],
    }

    headers = {
        "Authorization": f"Bearer {settings.GROQ_API_KEY}",
        "Content-Type": "application/json",
    }

    async with httpx.AsyncClient(timeout=30.0) as client:
        try:
            response = await client.post(settings.GROQ_API_URL, json=payload, headers=headers)
            response.raise_for_status()
            data = response.json()
            choices = data.get("choices") or []
            if choices:
                message = choices[0].get("message", {})
                text = message.get("content") or message.get("text") or ""
            else:
                text = data.get("output") or data.get("response") or data.get("text") or str(data)
            return AIResponse(response=text)
        except httpx.HTTPStatusError as exc:
            status_code = exc.response.status_code if exc.response is not None else 502
            if status_code in {401, 403}:
                raise HTTPException(
                    status_code=503,
                    detail=(
                        "The AI tutor is unavailable right now because the configured Groq API key "
                        "is invalid or missing. Please update GROQ_API_KEY and restart the backend."
                    ),
                )
            if status_code in {429, 500, 502, 503}:
                raise HTTPException(
                    status_code=502,
                    detail="The AI tutor is temporarily unavailable. Please try again in a moment.",
                )
            raise HTTPException(status_code=502, detail=f"AI service error: {_provider_error_message(exc.response)}")
        except Exception as exc:
            raise HTTPException(status_code=502, detail=f"AI service error: {str(exc)}")
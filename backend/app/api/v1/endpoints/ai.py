from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
import httpx

from app.core.config import settings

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

    payload = {
        "prompt": request.prompt,
        "model": request.model,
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
            text = data.get("output") or data.get("response") or data.get("text") or str(data)
            return AIResponse(response=text)
        except httpx.HTTPStatusError as exc:
            raise HTTPException(status_code=500, detail=f"AI service error: {exc.response.text}")
        except Exception as exc:
            raise HTTPException(status_code=500, detail=f"AI service error: {str(exc)}")
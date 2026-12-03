from functools import lru_cache

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse

from app.chat import service
from app.chat.schemas import ChatRequest, ChatResponse
from app.llm.base import LLMError
from app.llm.gemini import GeminiProvider

router = APIRouter()


@lru_cache(maxsize=1)
def get_provider():
    return GeminiProvider()


@router.post("/chat", response_model=ChatResponse)
def chat(req: ChatRequest, provider=Depends(get_provider)):
    try:
        return service.jawab(req, provider)
    except LLMError:
        return JSONResponse(
            status_code=503,
            content={"code": "MODEL_UNAVAILABLE", "detail": "Asisten sedang tidak tersedia, coba lagi nanti."},
        )

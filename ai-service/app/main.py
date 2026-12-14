from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI

from app.chat.router import router as chat_router
from app.core.auth import UnauthorizedError, unauthorized_handler, verify_token
from app.intent import classifier


@asynccontextmanager
async def lifespan(app: FastAPI):
    classifier.load()
    yield


app = FastAPI(title="AI Service Mr. Tea & Jasuke", lifespan=lifespan)
app.add_exception_handler(UnauthorizedError, unauthorized_handler)
app.include_router(chat_router, dependencies=[Depends(verify_token)])


@app.get("/health")
def health():
    return {"status": "ok"}

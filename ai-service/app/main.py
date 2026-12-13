from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.chat.router import router as chat_router
from app.intent import classifier


@asynccontextmanager
async def lifespan(app: FastAPI):
    classifier.load()
    yield


app = FastAPI(title="AI Service Mr. Tea & Jasuke", lifespan=lifespan)
app.include_router(chat_router)

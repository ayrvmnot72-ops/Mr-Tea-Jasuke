from typing import Literal, Optional

from pydantic import BaseModel, Field, field_validator


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class StockItem(BaseModel):
    code: Optional[str] = None
    name: Optional[str] = None
    unit: Optional[str] = None
    currentStock: Optional[float] = None
    minStock: Optional[float] = None
    criticalStock: Optional[float] = None
    status: Optional[Literal["AMAN", "WASPADA", "KRITIS"]] = None


class TopMenu(BaseModel):
    name: str
    totalQty: int


class ForecastItem(BaseModel):
    ingredientCode: Optional[str] = None
    ingredientName: Optional[str] = None
    unit: Optional[str] = None
    predictedQty: float
    currentStock: Optional[float] = None
    minStock: Optional[float] = None
    recommendedRestock: Optional[float] = None


class ChatForecast(BaseModel):
    targetDate: Optional[str] = None
    warnings: list[str] = []
    predictions: list[ForecastItem] = []


class ChatContext(BaseModel):
    asOf: Optional[str] = None
    stock: Optional[list[StockItem]] = None
    todayRevenue: Optional[int] = None
    todayOrders: Optional[int] = None
    topMenu: Optional[list[TopMenu]] = None
    forecast: Optional[ChatForecast] = None


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1000)
    sessionId: Optional[str] = None
    history: list[ChatTurn] = Field(default_factory=list, max_length=6)
    context: Optional[ChatContext] = None

    @field_validator("message")
    @classmethod
    def _tidak_kosong(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Pesan tidak boleh kosong")
        return v


class ChatSource(BaseModel):
    type: Literal["DATABASE", "SOP_DOCUMENT"]
    title: str
    section: Optional[str] = None


class ChatResponse(BaseModel):
    sessionId: Optional[str] = None
    answer: str
    intent: Optional[Literal["CEK_STOK", "OMZET_PENJUALAN", "PERKIRAAN_BELANJA", "SOP_PANDUAN"]] = None
    refused: bool = False
    sources: list[ChatSource] = []
    provider: Optional[Literal["GEMINI", "OLLAMA"]] = None
    model: Optional[str] = None
    latencyMs: int

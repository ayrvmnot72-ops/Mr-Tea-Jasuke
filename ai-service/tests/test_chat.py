import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.chat import router as chat_router
from app.llm.base import LLMError


class FakeLLM:
    name = "GEMINI"
    model = "gemini-fake"

    def __init__(self, jawaban="Jawaban palsu.", error=None):
        self.jawaban = jawaban
        self.error = error
        self.calls = []

    def generate(self, system, history, message):
        self.calls.append((system, history, message))
        if self.error:
            raise self.error
        return self.jawaban


@pytest.fixture
def llm():
    return FakeLLM()


@pytest.fixture
def client(llm):
    app = FastAPI()
    app.include_router(chat_router.router)
    app.dependency_overrides[chat_router.get_provider] = lambda: llm
    return TestClient(app)


STOK = {
    "stock": [
        {"code": "BHN-01", "name": "Daun Teh", "unit": "gram", "currentStock": 2000,
         "minStock": 800, "criticalStock": 350, "status": "AMAN"}
    ]
}
OMZET = {"todayRevenue": 491000, "todayOrders": 62, "topMenu": [{"name": "Teh Ori 3K", "totalQty": 59}]}
FORECAST = {
    "forecast": {
        "targetDate": "2026-11-15",
        "predictions": [
            {"ingredientCode": "BHN-01", "ingredientName": "Daun Teh", "unit": "gram",
             "predictedQty": 3295.0, "currentStock": 1192.3, "minStock": 4000.0,
             "recommendedRestock": 6102.7}
        ],
    }
}


def post(client, message, context=None, **extra):
    body = {"message": message, **extra}
    if context is not None:
        body["context"] = context
    return client.post("/chat", json=body)


@pytest.mark.parametrize("message", ["", "   ", "x" * 1001])
def test_pesan_tidak_valid_ditolak_422(client, llm, message):
    assert post(client, message).status_code == 422
    assert llm.calls == []


def test_history_lebih_dari_6_ditolak_422(client):
    history = [{"role": "user", "content": "hai"}] * 7
    assert post(client, "Stok gula berapa?", history=history).status_code == 422


def test_di_luar_konteks_ditolak_tanpa_llm(client, llm):
    r = post(client, "Siapa presiden Indonesia?", sessionId="s1")
    body = r.json()
    assert r.status_code == 200
    assert body["refused"] is True
    assert body["intent"] is None
    assert body["provider"] is None
    assert body["model"] is None
    assert body["sessionId"] == "s1"
    assert llm.calls == []


def test_cek_stok_memakai_data_context(client, llm):
    r = post(client, "Stok daun teh tinggal berapa?", STOK)
    body = r.json()
    assert r.status_code == 200
    assert body["answer"] == "Jawaban palsu."
    assert body["intent"] == "CEK_STOK"
    assert body["refused"] is False
    assert body["provider"] == "GEMINI"
    assert body["model"] == "gemini-fake"
    assert isinstance(body["latencyMs"], int)
    assert body["sources"][0]["type"] == "DATABASE"
    assert "2000" in llm.calls[0][0]


def test_cek_stok_tanpa_data_dijawab_tidak_tersedia(client, llm):
    body = post(client, "Stok daun teh tinggal berapa?").json()
    assert "tidak tersedia" in body["answer"].lower()
    assert body["intent"] == "CEK_STOK"
    assert body["sources"] == []
    assert body["provider"] is None
    assert body["model"] is None
    assert llm.calls == []


def test_omzet_memakai_data_context(client, llm):
    body = post(client, "Omzet hari ini berapa?", OMZET).json()
    assert body["intent"] == "OMZET_PENJUALAN"
    assert "491000" in llm.calls[0][0]


def test_omzet_tanpa_data_dijawab_tidak_tersedia(client, llm):
    body = post(client, "Omzet hari ini berapa?").json()
    assert "tidak tersedia" in body["answer"].lower()
    assert llm.calls == []


def test_perkiraan_belanja_tanpa_forecast_tidak_tersedia(client, llm):
    body = post(client, "Besok perlu belanja apa saja?", STOK).json()
    assert body["intent"] == "PERKIRAAN_BELANJA"
    assert "tidak tersedia" in body["answer"].lower()
    assert llm.calls == []


def test_perkiraan_belanja_dengan_forecast(client, llm):
    body = post(client, "Besok perlu belanja apa saja?", FORECAST).json()
    assert body["intent"] == "PERKIRAAN_BELANJA"
    assert "6102.7" in llm.calls[0][0]


def test_history_diteruskan_ke_llm(client, llm):
    history = [{"role": "user", "content": "Halo"}, {"role": "assistant", "content": "Hai!"}]
    post(client, "Stok daun teh tinggal berapa?", STOK, history=history)
    assert llm.calls[0][1] == history


def test_sop_tanpa_dokumen_dijawab_tidak_tahu(client, llm, monkeypatch):
    monkeypatch.setattr("app.chat.service.retrieve", lambda q, k=3: [])
    body = post(client, "Cara tutup shift gimana?").json()
    assert body["intent"] == "SOP_PANDUAN"
    assert "tidak" in body["answer"].lower()
    assert body["sources"] == []
    assert llm.calls == []


def test_llm_gagal_503_model_unavailable(client):
    app = client.app
    app.dependency_overrides[chat_router.get_provider] = lambda: FakeLLM(error=LLMError("down"))
    r = post(client, "Stok daun teh tinggal berapa?", STOK)
    assert r.status_code == 503
    assert r.json()["code"] == "MODEL_UNAVAILABLE"
    assert r.json()["detail"]


def test_error_tak_terduga_500_terstruktur(client):
    client.app.dependency_overrides[chat_router.get_provider] = lambda: FakeLLM(error=RuntimeError("boom"))
    r = post(client, "Stok daun teh tinggal berapa?", STOK)
    assert r.status_code == 500
    assert r.json()["code"] == "INTERNAL_ERROR"
    assert r.json()["detail"]
    assert "boom" not in r.text

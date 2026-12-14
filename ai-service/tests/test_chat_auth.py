import pytest
from fastapi.testclient import TestClient

from app.chat import router as chat_router
from app.llm.base import LLMError
from app.main import app

TOKEN = "token-uji-rahasia"
BODY = {"message": "halo"}


class ProviderPalsu:
    name = "PALSU"

    def generate(self, *a, **k):
        raise LLMError("tidak dipakai")


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setenv("AI_SERVICE_TOKEN", TOKEN)
    app.dependency_overrides[chat_router.get_provider] = lambda: [ProviderPalsu()]
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_tanpa_token_ditolak(client):
    r = client.post("/chat", json=BODY)
    assert r.status_code == 401
    assert r.json()["code"] == "UNAUTHORIZED"


def test_token_salah_ditolak(client):
    r = client.post("/chat", json=BODY, headers={"X-Service-Token": "salah"})
    assert r.status_code == 401
    assert r.json()["code"] == "UNAUTHORIZED"


def test_token_non_ascii_ditolak_bukan_500(client):
    r = client.post("/chat", json=BODY, headers={"X-Service-Token": "tokén".encode("latin-1")})
    assert r.status_code == 401


def test_token_benar_lolos_auth(client):
    r = client.post("/chat", json=BODY, headers={"X-Service-Token": TOKEN})
    assert r.status_code != 401


def test_token_benar_input_kosong_422(client):
    r = client.post("/chat", json={"message": ""}, headers={"X-Service-Token": TOKEN})
    assert r.status_code == 422


def test_env_token_tidak_diset_menolak_semua(client, monkeypatch):
    monkeypatch.delenv("AI_SERVICE_TOKEN")
    r = client.post("/chat", json=BODY, headers={"X-Service-Token": ""})
    assert r.status_code == 401


def test_health_tanpa_token(client):
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json() == {"status": "ok"}

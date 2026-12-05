import pytest


@pytest.fixture(autouse=True)
def _tanpa_api_key_asli(monkeypatch):
    """Tes tidak boleh memanggil Gemini asli (embedding maupun LLM)."""
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)

import csv
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.chat import prompts, router as chat_router, service
from app.rag import chunking
from app.rag.retriever_tfidf import retrieve
from app.rag.types import Source

SOAL = Path(__file__).parent.parent / "data" / "sop" / "pertanyaan_uji_sop.csv"


def _soal(ekspektasi):
    with SOAL.open(encoding="utf-8") as f:
        return [r for r in csv.DictReader(f) if r["ekspektasi"] == ekspektasi]


class FakeLLM:
    name = "GEMINI"
    model = "gemini-fake"

    def __init__(self, jawaban):
        self.jawaban = jawaban
        self.calls = []

    def generate(self, system, history, message):
        self.calls.append((system, history, message))
        return self.jawaban


def make_client(llm):
    app = FastAPI()
    app.include_router(chat_router.router)
    app.dependency_overrides[chat_router.get_provider] = lambda: llm
    return TestClient(app)


def post(client, message="Apa langkah menutup shift?"):
    return client.post("/chat", json={"message": message}).json()


# --- chunking ---

def test_chunking_per_bagian_dengan_metadata():
    chunks = chunking.load_chunks()
    assert len(chunks) >= 30
    assert all(c.doc_id and c.title and c.section and c.text for c in chunks)
    assert {"sop-03-tutup-shift-selisih-stok", "sop-09-takaran-minuman"} <= {c.doc_id for c in chunks}
    toleransi = [c for c in chunks if c.section == "Selisih dan toleransi"]
    assert toleransi and "toleransi" in toleransi[0].text.lower()


# --- retrieval sementara (TF-IDF) ---

def test_retrieve_mengembalikan_source_terurut():
    hasil = retrieve("Apa itu toleransi selisih?", k=3)
    assert 1 <= len(hasil) <= 3
    assert isinstance(hasil[0], Source)
    assert hasil[0].doc_id == "sop-03-tutup-shift-selisih-stok"
    assert [s.score for s in hasil] == sorted((s.score for s in hasil), reverse=True)


def test_retrieve_hit_at_5_tingkat_bagian_pada_soal_uji():
    soal = _soal("dijawab")
    assert len(soal) >= 10
    hit = sum(
        any(s.doc_id == r["dokumen_sumber"] and s.section == r["bagian"] for s in retrieve(r["pertanyaan"], k=5))
        for r in soal
    )
    assert hit / len(soal) >= 0.95


# --- alur jawaban SOP di /chat ---

def test_jawaban_sop_bersitasi():
    llm = FakeLLM("Buka menu Tutup shift, hitung stok fisik, lalu tekan Tutup Shift [1].")
    body = post(make_client(llm))
    assert body["intent"] == "SOP_PANDUAN"
    assert body["refused"] is False
    assert body["provider"] == "GEMINI"
    assert "[1]" not in body["answer"]
    assert "Sumber:" in body["answer"]
    assert body["sources"] and all(s["type"] == "SOP_DOCUMENT" for s in body["sources"])
    assert body["sources"][0]["title"] and body["sources"][0]["section"]


def test_prompt_memuat_teks_sumber():
    llm = FakeLLM("Jawaban [1].")
    post(make_client(llm))
    system = llm.calls[0][0]
    assert "[1]" in system and "TIDAK_TAHU" in system
    assert "isi rak" in system.lower()


def test_hanya_sumber_yang_dikutip_dilaporkan():
    llm = FakeLLM("Ini jawabannya [2].")
    body = post(make_client(llm))
    assert len(body["sources"]) == 1


def test_tanpa_kutipan_semua_sumber_dilaporkan():
    llm = FakeLLM("Jawaban tanpa penanda.")
    body = post(make_client(llm))
    assert len(body["sources"]) >= 1


def test_llm_menjawab_tidak_tahu():
    llm = FakeLLM("TIDAK_TAHU")
    body = post(make_client(llm))
    assert body["answer"] == prompts.SOP_TIDAK_TAHU
    assert body["sources"] == []
    assert body["intent"] == "SOP_PANDUAN"
    assert body["refused"] is False


def test_retrieval_kosong_tidak_memanggil_llm(monkeypatch):
    monkeypatch.setattr(service, "retrieve", lambda q, k=3: [])
    llm = FakeLLM("tidak dipakai")
    body = post(make_client(llm))
    assert body["answer"] == prompts.SOP_TIDAK_TAHU
    assert body["sources"] == []
    assert llm.calls == []


def test_penanda_gabungan_dihapus_dan_dikutip():
    llm = FakeLLM("Shift tetap berjalan [1, 2]. Tutup lewat halaman Tutup Shift [2,3].")
    body = post(make_client(llm))
    assert "[" not in body["answer"].split("Sumber:")[0]
    assert len(body["sources"]) == 3


def test_prompt_melarang_menyamakan_item_lain():
    llm = FakeLLM("Jawaban [1].")
    post(make_client(llm))
    assert "item lain" in llm.calls[0][0]


def test_tanda_baca_sisa_penanda_dirapikan():
    llm = FakeLLM("Airnya adalah 500 ml [1], [2].")
    body = post(make_client(llm))
    assert body["answer"].startswith("Airnya adalah 500 ml.")

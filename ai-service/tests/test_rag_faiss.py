import re
import zlib

import numpy as np
import pytest

from app.rag import chunking, retriever_faiss as rf, retriever_tfidf
from app.rag.types import Source

DIM = 64


def fake_embed(texts):
    """Bag-of-words ter-hash, ter-normalisasi. Deterministik, tanpa jaringan."""
    out = np.zeros((len(texts), DIM), dtype="float32")
    for i, t in enumerate(texts):
        for w in re.findall(r"\w+", t.lower()):
            out[i, zlib.crc32(w.encode()) % DIM] += 1
    return out / np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-9)


@pytest.fixture
def index_palsu(tmp_path, monkeypatch):
    faiss_path, meta_path = tmp_path / "i.faiss", tmp_path / "i.json"
    monkeypatch.setattr(rf, "INDEX_PATH", faiss_path)
    monkeypatch.setattr(rf, "META_PATH", meta_path)
    monkeypatch.setattr(rf, "_embed", fake_embed)
    monkeypatch.setattr(rf, "MIN_SCORE", 0.2)
    rf._load.cache_clear()
    rf.build_index()
    yield
    rf._load.cache_clear()


def test_build_index_menulis_berkas_dan_metadata(index_palsu):
    import json

    meta = json.loads(rf.META_PATH.read_text())
    assert rf.INDEX_PATH.exists()
    assert meta["jumlah"] == len(chunking.load_chunks())
    assert meta["model"] and meta["dim"] == DIM and len(meta["chunks_sha256"]) == 64


def test_retrieve_faiss_mengembalikan_source_terurut(index_palsu):
    hasil = rf.retrieve("Apa itu toleransi selisih stok?", k=3)
    assert 1 <= len(hasil) <= 3
    assert isinstance(hasil[0], Source)
    assert hasil[0].section == "Selisih dan toleransi"
    assert [s.score for s in hasil] == sorted((s.score for s in hasil), reverse=True)


def test_skor_di_bawah_ambang_dibuang(index_palsu, monkeypatch):
    monkeypatch.setattr(rf, "MIN_SCORE", 0.99)
    assert rf.retrieve("xyzzy qwerty", k=5) == []


def test_embedding_gagal_jatuh_ke_tfidf(index_palsu, monkeypatch):
    def rusak(texts):
        raise RuntimeError("API mati")

    monkeypatch.setattr(rf, "_embed", rusak)
    hasil = rf.retrieve("Apa itu toleransi selisih?", k=3)
    assert hasil == retriever_tfidf.retrieve("Apa itu toleransi selisih?", k=3)
    assert hasil


def test_index_tidak_ada_jatuh_ke_tfidf_tanpa_memanggil_embedding(tmp_path, monkeypatch):
    monkeypatch.setattr(rf, "INDEX_PATH", tmp_path / "tidak-ada.faiss")
    monkeypatch.setattr(rf, "META_PATH", tmp_path / "tidak-ada.json")
    panggilan = []
    monkeypatch.setattr(rf, "_embed", lambda *a, **k: panggilan.append(1))
    rf._load.cache_clear()
    assert rf.retrieve("Apa itu toleransi selisih?", k=3)
    assert panggilan == []


def test_index_basi_jatuh_ke_tfidf(index_palsu, monkeypatch):
    chunks = chunking.load_chunks()
    monkeypatch.setattr(chunking, "load_chunks", lambda *a, **k: chunks[:-1])
    monkeypatch.setattr(rf, "load_chunks", lambda *a, **k: chunks[:-1])
    rf._load.cache_clear()
    assert rf._load() is None
    assert rf.retrieve("Apa itu toleransi selisih?", k=3)


def test_index_terkomit_sesuai_chunk_saat_ini():
    """Gagal bila SOP berubah tetapi `python scripts/build_rag_index.py` belum dijalankan ulang."""
    rf._load.cache_clear()
    assert rf._load() is not None


def test_awalan_tugas_retrieval_gemini_embedding_2():
    c = chunking.load_chunks()[0]
    assert rf._query("cara tutup shift") == "task: search result | query: cara tutup shift"
    assert rf._doc(c).startswith("title: ") and " | text: " in rf._doc(c)
    assert rf._model() == "gemini-embedding-2"


def test_embed_satu_content_per_teks(monkeypatch):
    """gemini-embedding-2 menggabungkan list string jadi satu vektor; pastikan kita membungkus per teks."""
    from google import genai

    dipanggil = {}

    class FakeModels:
        def embed_content(self, model, contents, config):
            dipanggil.update(model=model, n=len(contents), dim=config.output_dimensionality)
            vec = [type("E", (), {"values": [1.0] + [0.0] * (DIM - 1)})() for _ in contents]
            return type("R", (), {"embeddings": vec})()

    class FakeClient:
        def __init__(self, **kw):
            self.models = FakeModels()

    monkeypatch.setenv("GEMINI_API_KEY", "x")
    monkeypatch.setattr(genai, "Client", FakeClient)
    monkeypatch.setattr(rf, "DIM", DIM)
    out = rf._embed(["a", "b", "c"])
    assert out.shape == (3, DIM)
    assert dipanggil == {"model": "gemini-embedding-2", "n": 3, "dim": DIM}

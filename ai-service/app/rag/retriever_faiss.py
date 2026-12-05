"""Retriever semantik: embedding Gemini + indeks FAISS (T10/J22).

Index dibangun offline (`python scripts/build_rag_index.py`) dan dimuat sekali.
Embedding query memanggil Gemini; bila index hilang/basi atau panggilan gagal,
jatuh ke retriever TF-IDF. Signature sama: retrieve(query, k) -> list[Source].
"""

import hashlib
import json
import os
from functools import lru_cache
from pathlib import Path

import numpy as np

from app.rag import retriever_tfidf
from app.rag.chunking import load_chunks
from app.rag.types import Source

INDEX_PATH = Path(__file__).parent / "sop_index.faiss"
META_PATH = Path(__file__).parent / "sop_index.json"
DIM = 768
MIN_SCORE = 0.67  # cosine; query di luar topik 0,55-0,62, jawaban benar >= 0,72 (docs/pengujian-rag.md)
_QUERY_TIMEOUT_MS = 8_000


def _model() -> str:
    return os.environ.get("GEMINI_EMBED_MODEL", "gemini-embedding-2")


def _embed(texts: list[str]) -> np.ndarray:
    """Embedding Gemini, ter-normalisasi (n, DIM) float32, satu vektor per teks.

    gemini-embedding-2 menggabungkan daftar string menjadi satu embedding, jadi
    tiap teks dibungkus `Content` sendiri. Tugas retrieval ditulis di dalam teks
    (task_type tidak dipakai model ini): lihat `_doc` dan `_query`.
    """
    from google import genai

    key = os.environ.get("GEMINI_API_KEY")
    if not key:
        raise RuntimeError("GEMINI_API_KEY belum diset")
    client = genai.Client(
        api_key=key, http_options=genai.types.HttpOptions(api_version="v1beta", timeout=_QUERY_TIMEOUT_MS)
    )
    resp = client.models.embed_content(
        model=_model(),
        contents=[genai.types.Content(parts=[genai.types.Part.from_text(text=t)]) for t in texts],
        config=genai.types.EmbedContentConfig(output_dimensionality=DIM),
    )
    vec = np.array([e.values for e in resp.embeddings], dtype="float32")
    if len(vec) != len(texts):
        raise RuntimeError(f"embedding {len(vec)} != teks {len(texts)}")
    return vec / np.maximum(np.linalg.norm(vec, axis=1, keepdims=True), 1e-9)


def _teks(c: Source) -> str:
    return f"{c.title} - {c.section}\n{c.text}"


def _doc(c: Source) -> str:
    return f"title: {c.title} - {c.section} | text: {c.text}"


def _query(q: str) -> str:
    return f"task: search result | query: {q}"


def _sha(chunks: list[Source]) -> str:
    return hashlib.sha256("\n".join(_teks(c) for c in chunks).encode()).hexdigest()


def build_index() -> int:
    """Embed semua chunk SOP lalu tulis index + metadata. Mengembalikan jumlah chunk."""
    import faiss

    chunks = load_chunks()
    vec = _embed([_doc(c) for c in chunks])
    index = faiss.IndexFlatIP(vec.shape[1])  # vektor ter-normalisasi: inner product = cosine
    index.add(vec)
    faiss.write_index(index, str(INDEX_PATH))
    META_PATH.write_text(
        json.dumps(
            {"model": _model(), "dim": int(vec.shape[1]), "jumlah": len(chunks), "chunks_sha256": _sha(chunks)},
            indent=2,
        )
        + "\n"
    )
    return len(chunks)


@lru_cache(maxsize=1)
def _load():
    """(index, chunks), atau None bila index tidak ada/basi/tidak terbaca."""
    try:
        import faiss

        meta = json.loads(META_PATH.read_text())
        chunks = load_chunks()
        if meta["chunks_sha256"] != _sha(chunks):
            return None
        index = faiss.read_index(str(INDEX_PATH))
        return (index, chunks) if index.ntotal == len(chunks) else None
    except Exception:
        return None


def retrieve(query: str, k: int = 3) -> list[Source]:
    loaded = _load()
    if loaded is not None:
        index, chunks = loaded
        try:
            skor, idx = index.search(_embed([_query(query)]), k)
        except Exception:
            return retriever_tfidf.retrieve(query, k)
        return [
            chunks[i]._replace(score=float(s)) for s, i in zip(skor[0], idx[0]) if i >= 0 and s >= MIN_SCORE
        ]
    return retriever_tfidf.retrieve(query, k)

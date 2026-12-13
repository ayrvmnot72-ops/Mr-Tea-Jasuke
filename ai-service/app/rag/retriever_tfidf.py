"""Retriever TF-IDF sementara sampai index.py (Alfian) tersedia; signature sama."""

import re
from functools import lru_cache

from sklearn.feature_extraction.text import TfidfVectorizer

from app.rag.chunking import load_chunks
from app.rag.types import Source

MIN_SCORE = 0.05
_AWALAN = re.compile(r"\b(?:meng|meny|mem|men|me|ber|ter|di|pe|per)(?=\w{4,})")


def _norm(teks: str) -> str:
    """Buang awalan umum ('menutup' = 'tutup') dan samakan 'teh' dengan 'tea'."""
    return re.sub(r"\bteh\b", "tea", _AWALAN.sub("", teks.lower()))


@lru_cache(maxsize=1)
def _index():
    chunks = load_chunks()
    vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), sublinear_tf=True)
    matrix = vec.fit_transform(_norm(f"{c.title} {c.section} {c.text}") for c in chunks)
    return chunks, vec, matrix


def retrieve(query: str, k: int = 3) -> list[Source]:
    chunks, vec, matrix = _index()
    skor = (matrix @ vec.transform([_norm(query)]).T).toarray().ravel()
    urut = skor.argsort()[::-1][:k]
    return [chunks[i]._replace(score=float(skor[i])) for i in urut if skor[i] >= MIN_SCORE]

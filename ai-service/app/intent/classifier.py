"""Intent classifier 5 kelas (T9). Model dimuat sekali, bukan per request."""

import json
from functools import lru_cache
from pathlib import Path
from typing import NamedTuple

import joblib

_DIR = Path(__file__).parent
_NAMA = "intent_clf_v1"


class IntentResult(NamedTuple):
    label: str
    confidence: float


@lru_cache(maxsize=1)
def _model():
    return joblib.load(_DIR / f"{_NAMA}.joblib")


@lru_cache(maxsize=1)
def metadata() -> dict:
    return json.loads((_DIR / f"{_NAMA}.json").read_text(encoding="utf-8"))


def load() -> None:
    """Panggil saat startup agar model siap sebelum request pertama."""
    _model()
    metadata()


def predict(teks: str) -> IntentResult:
    proba = _model().predict_proba([teks])[0]
    i = int(proba.argmax())
    return IntentResult(str(_model().classes_[i]), float(proba[i]))

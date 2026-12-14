"""Latih intent classifier dari korpus intent_corpus_<versi>.csv (hiperparameter sama dengan notebook v1).

Dari folder ai-service/:  python3.11 scripts/latih_intent.py [versi]
"""
import hashlib, json, sys, warnings
from datetime import date
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import f1_score
from sklearn.model_selection import StratifiedKFold, cross_val_predict, train_test_split
from sklearn.pipeline import FeatureUnion, Pipeline

warnings.filterwarnings("ignore")
SEED, VERSION = 42, (sys.argv[1] if len(sys.argv) > 1 else "v2")
ROOT = Path(__file__).resolve().parent.parent
CORPUS = ROOT / f"data/intent_corpus/intent_corpus_{VERSION}.csv"
OUT = ROOT / "app/intent"

df = pd.read_csv(CORPUS)
X, y = df["teks"], df["label"]


def model():
    f = FeatureUnion([
        ("w", TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True)),
        ("c", TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 5), sublinear_tf=True)),
    ])
    return Pipeline([("f", f), ("m", LogisticRegression(max_iter=2000, C=10, class_weight="balanced"))])


Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=0.2, stratify=y, random_state=SEED)
f1_holdout = f1_score(yte, model().fit(Xtr, ytr).predict(Xte), average="macro")
skf = StratifiedKFold(5, shuffle=True, random_state=SEED)
f1_cv = f1_score(y, cross_val_predict(model(), X, y, cv=skf), average="macro")
final = model().fit(X, y)

nama = f"intent_clf_{VERSION}"
joblib.dump(final, OUT / f"{nama}.joblib", compress=3)
meta = {
    "nama": nama, "versi": VERSION, "tanggal": date.today().isoformat(),
    "model": "TfidfVectorizer(kata 1-2gram + char_wb 2-5gram) + LogisticRegression(C=10, class_weight=balanced)",
    "kelas": sorted(y.unique().tolist()),
    "korpus": {
        "berkas": CORPUS.name, "jumlah": int(len(df)),
        "per_kelas": {k: int(v) for k, v in y.value_counts().sort_index().items()},
        "sha256": hashlib.sha256(CORPUS.read_bytes()).hexdigest(),
    },
    "evaluasi": {"f1_macro_cv5": round(float(f1_cv), 4), "f1_macro_holdout": round(float(f1_holdout), 4), "seed": SEED},
    "lingkungan": {"scikit_learn": sklearn.__version__, "numpy": np.__version__},
}
(OUT / f"{nama}.json").write_text(json.dumps(meta, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print(json.dumps(meta["evaluasi"]), meta["korpus"]["per_kelas"])

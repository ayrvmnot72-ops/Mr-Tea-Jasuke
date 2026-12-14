"""Bandingkan konfigurasi intent classifier pada korpus final (T9).

Mengukur F1-macro (holdout 20% dan CV-5, seed 42) untuk: 4 konfigurasi model,
pengaruh class_weight (keseimbangan kelas), dan penyetelan hiperparameter C.
Tidak menimpa artefak di app/intent/.

Dari folder ai-service/:  python3.11 scripts/bandingkan_intent.py [versi]
"""
import sys, warnings
from pathlib import Path

import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import f1_score
from sklearn.model_selection import StratifiedKFold, cross_val_predict, train_test_split
from sklearn.pipeline import FeatureUnion, Pipeline
from sklearn.svm import LinearSVC

warnings.filterwarnings("ignore")
SEED, VERSION = 42, (sys.argv[1] if len(sys.argv) > 1 else "v3")
df = pd.read_csv(Path(__file__).resolve().parent.parent / f"data/intent_corpus/intent_corpus_{VERSION}.csv")
X, y = df["teks"], df["label"]


def fitur(karakter):
    w = ("w", TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True))
    if not karakter:
        return Pipeline([w])
    return FeatureUnion([w, ("c", TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 5), sublinear_tf=True))])


def buat(karakter, algo, C, cw):
    clf = LogisticRegression(max_iter=2000, C=C, class_weight=cw) if algo == "LR" else LinearSVC(C=C, class_weight=cw)
    return Pipeline([("f", fitur(karakter)), ("m", clf)])


Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=0.2, stratify=y, random_state=SEED)
skf = StratifiedKFold(5, shuffle=True, random_state=SEED)


def ukur(*arg):
    h = f1_score(yte, buat(*arg).fit(Xtr, ytr).predict(Xte), average="macro")
    c = f1_score(y, cross_val_predict(buat(*arg), X, y, cv=skf), average="macro")
    return f"{h:.3f}", f"{c:.3f}"


print(f"Korpus {VERSION}: {len(df)} kalimat;", dict(y.value_counts().sort_index()))
print("\n## Perbandingan konfigurasi (C=10 LR, C=1 SVC, class_weight=balanced)")
print("| Model | F1-macro holdout | F1-macro CV-5 |\n|---|---|---|")
for nama, a in [("TF-IDF kata + Logistic Regression", (False, "LR", 10, "balanced")),
                ("TF-IDF kata+karakter + Logistic Regression", (True, "LR", 10, "balanced")),
                ("TF-IDF kata + LinearSVC", (False, "SVC", 1, "balanced")),
                ("TF-IDF kata+karakter + LinearSVC", (True, "SVC", 1, "balanced"))]:
    print(f"| {nama} | {' | '.join(ukur(*a))} |")
print("\n## Keseimbangan kelas (kata+karakter + LR, C=10)")
print("| class_weight | F1-macro holdout | F1-macro CV-5 |\n|---|---|---|")
for cw in ("balanced", None):
    print(f"| {cw} | {' | '.join(ukur(True, 'LR', 10, cw))} |")
print("\n## Penyetelan hiperparameter C (kata+karakter + LR, balanced)")
print("| C | F1-macro holdout | F1-macro CV-5 |\n|---|---|---|")
for C in (1, 3, 10, 30, 100):
    print(f"| {C} | {' | '.join(ukur(True, 'LR', C, 'balanced'))} |")

"""Jalankan soal SOP v2 lewat /chat dengan retriever dan Gemini asli.

Dari folder ai-service/ (GEMINI_API_KEY dari environment, jangan ditulis di file):

    python3.11 scripts/uji_sop_v2.py > hasil_sop_v2.md
"""
import csv
import os
import sys
import time
from pathlib import Path

from fastapi import FastAPI
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from app.chat import router as chat_router  # noqa: E402
from app.intent import classifier  # noqa: E402

classifier.load()
app = FastAPI()
app.include_router(chat_router.router)
client = TestClient(app)

SOAL = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent / "data" / "sop" / "pertanyaan_uji_sop_v2.csv"
print("| ID | Ekspektasi | Intent | Refused | Sumber | Kata kunci | Jawaban |")
print("|---|---|---|---|---|---|---|")
for r in csv.DictReader(SOAL.open(encoding="utf-8")):
    d = client.post("/chat", json={"message": r["pertanyaan"]}).json()
    time.sleep(float(os.environ.get("UJI_JEDA_DETIK", "0")))  # hindari batas laju Gemini
    jawab = (d.get("answer") or d.get("detail") or "").replace("\n", " ")
    src = "; ".join(s["section"] for s in d.get("sources", []))
    kk = r.get("kata_kunci", "").split("|") if r.get("kata_kunci") else []
    ok = "ya" if kk and any(k.lower() in jawab.lower() for k in kk) else ("-" if not kk else "TIDAK")
    print(f"| {r['id']} | {r['ekspektasi']} | {d.get('intent')} | {d.get('refused')} | {src} | {ok} | {jawab[:200]} |")

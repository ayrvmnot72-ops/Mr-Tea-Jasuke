"""Bangun ulang index FAISS SOP. Jalankan setelah isi data/sop/ berubah.

    GEMINI_API_KEY=... python scripts/build_rag_index.py
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent))

from app.rag import retriever_faiss  # noqa: E402

if __name__ == "__main__":
    print(f"{retriever_faiss.build_index()} chunk di-index -> {retriever_faiss.INDEX_PATH.name}")

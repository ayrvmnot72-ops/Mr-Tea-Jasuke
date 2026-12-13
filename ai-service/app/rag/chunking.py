import re
from pathlib import Path

from app.rag.types import Source

SOP_DIR = Path(__file__).parent.parent.parent / "data" / "sop"


def _frontmatter(teks: str) -> tuple[dict, str]:
    m = re.match(r"---\n(.*?)\n---\n(.*)", teks, re.DOTALL)
    meta = dict(l.split(": ", 1) for l in m.group(1).splitlines() if ": " in l)
    return meta, m.group(2)


def load_chunks(folder: Path = SOP_DIR) -> list[Source]:
    """Satu chunk per bagian `##` dari setiap dokumen SOP."""
    chunks = []
    for path in sorted(folder.glob("sop-*.md")):
        meta, isi = _frontmatter(path.read_text(encoding="utf-8"))
        for bagian in re.split(r"^## ", isi, flags=re.MULTILINE)[1:]:
            judul, _, badan = bagian.partition("\n")
            if badan.strip():
                chunks.append(Source(meta["id"], meta["judul"], judul.strip(), badan.strip()))
    return chunks

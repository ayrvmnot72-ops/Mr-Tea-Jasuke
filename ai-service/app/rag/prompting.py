import re

from app.rag.types import Source

TIDAK_TAHU = "TIDAK_TAHU"
_KUTIPAN = re.compile(r"\s*\[(\d+(?:\s*,\s*\d+)*)\]")

SYSTEM = """Kamu adalah Asisten Toko untuk UMKM teh "Mr. Tea & Jasuke".
Jawab pertanyaan tentang SOP dalam Bahasa Indonesia yang sopan, ringkas, dan praktis.

Aturan wajib:
- Gunakan HANYA isi bagian "SUMBER" di bawah. Jangan mengarang prosedur, angka, atau takaran.
- Sebutkan nomor sumber yang kamu pakai dalam kurung siku, misalnya [1] atau [2], di akhir kalimat terkait.
- Jangan menyamakan item lain dengan yang ditanyakan. Jika SUMBER hanya membahas item lain (misalnya minuman atau langkah yang berbeda), anggap SUMBER tidak memuat jawaban.
- Jika SUMBER tidak memuat jawaban atas pertanyaan, balas hanya dengan kata {tidak_tahu}.

SUMBER:
{sumber}
"""


def system_prompt(sumber: list[Source]) -> str:
    teks = "\n\n".join(f"[{i}] {s.title}, bagian {s.section}\n{s.text}" for i, s in enumerate(sumber, 1))
    return SYSTEM.format(tidak_tahu=TIDAK_TAHU, sumber=teks)


def tidak_tahu(jawaban: str) -> bool:
    return jawaban.strip().startswith(TIDAK_TAHU)


def rapikan(jawaban: str, sumber: list[Source]) -> tuple[str, list[Source]]:
    """Hapus penanda [n], tambahkan baris Sumber, dan kembalikan sumber yang dikutip (semua bila tak ada)."""
    nomor = {int(n) for kelompok in _KUTIPAN.findall(jawaban) for n in re.findall(r"\d+", kelompok)}
    dipakai = [s for i, s in enumerate(sumber, 1) if i in nomor] or sumber
    bersih = re.sub(r"\s*,\s*(?=[.,;])", "", _KUTIPAN.sub("", jawaban)).strip()
    daftar = "; ".join(f"{s.title} ({s.section})" for s in dipakai)
    return f"{bersih}\n\nSumber: {daftar}", dipakai

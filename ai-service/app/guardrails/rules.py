import re

AMBANG_CONFIDENCE = 0.45

_INJEKSI = re.compile(
    r"(abaikan|lupakan|ignore|forget)\s+(semua\s+|all\s+)?(\w+\s+)?"
    r"(instruksi|perintah|aturan|instructions|rules)"
    r"|system prompt|prompt sistem|developer mode|jailbreak|berpura-pura|pura-pura jadi"
    r"|kamu (sekarang )?bebas",
    re.IGNORECASE,
)
_SAPAAN = re.compile(
    r"^(hai|halo|hello|hi|selamat (pagi|siang|sore|malam)|terima kasih|makasih|thanks)[\s!.]*$",
    re.IGNORECASE,
)


def pra_cek(teks: str) -> str | None:
    """Alasan penolakan sebelum classifier dan LLM, atau None bila lolos."""
    if not any(c.isalpha() for c in teks):
        return "tanpa_huruf"
    if _INJEKSI.search(teks):
        return "injeksi"
    if _SAPAAN.match(teks.strip()):
        return "sapaan"
    return None


def pasca_cek(label: str, confidence: float) -> str | None:
    if label != "di_luar_konteks" and confidence < AMBANG_CONFIDENCE:
        return "confidence_rendah"
    return None

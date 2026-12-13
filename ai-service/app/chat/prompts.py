from app.chat.schemas import ChatContext

SYSTEM = """Kamu adalah Asisten Toko untuk UMKM teh "Mr. Tea & Jasuke".
Jawab dalam Bahasa Indonesia yang sopan, ringkas, dan praktis untuk karyawan atau pemilik toko.

Aturan wajib:
- Gunakan HANYA angka dan fakta dari bagian "DATA" di bawah. Jangan mengarang atau memperkirakan angka sendiri.
- Jika data yang ditanyakan tidak ada di "DATA", katakan bahwa data tersebut tidak tersedia.
- Jangan menjawab hal di luar operasional toko (stok, omzet, belanja bahan).

DATA:
{data}
"""

PENOLAKAN = (
    "Maaf, saya hanya bisa membantu soal operasional toko seperti stok, omzet, "
    "perkiraan belanja, dan panduan SOP. Silakan ajukan pertanyaan terkait hal tersebut."
)
SAPAAN = (
    "Halo! Ada yang bisa saya bantu soal stok, omzet, perkiraan belanja, atau panduan SOP?"
)
TIDAK_TERSEDIA = {
    "CEK_STOK": "Maaf, data stok saat ini tidak tersedia, jadi saya belum bisa menjawab.",
    "OMZET_PENJUALAN": "Maaf, data penjualan hari ini tidak tersedia, jadi saya belum bisa menjawab.",
    "PERKIRAAN_BELANJA": "Maaf, data perkiraan belanja tidak tersedia, jadi saya belum bisa menjawab.",
}
SOP_TIDAK_TAHU = (
    "Maaf, saya belum menemukan panduan SOP yang relevan, jadi saya tidak bisa menjawabnya. "
    "Silakan tanyakan ke pemilik atau rekan shift."
)


def _angka(v):
    return "tidak ada" if v is None else v


def data_untuk(intent: str, ctx: ChatContext | None) -> str | None:
    if ctx is None:
        return None
    if intent == "CEK_STOK" and ctx.stock:
        return "\n".join(
            f"- {s.name} ({s.code}): stok {_angka(s.currentStock)} {s.unit or ''}, "
            f"batas waspada {_angka(s.minStock)}, batas kritis {_angka(s.criticalStock)}, status {s.status}"
            for s in ctx.stock
        )
    if intent == "OMZET_PENJUALAN" and (ctx.todayRevenue is not None or ctx.topMenu):
        baris = [
            f"- Omzet hari ini: Rp{_angka(ctx.todayRevenue)}",
            f"- Jumlah pesanan hari ini: {_angka(ctx.todayOrders)}",
        ]
        baris += [f"- Menu terlaris: {m.name} ({m.totalQty} terjual)" for m in ctx.topMenu or []]
        return "\n".join(baris)
    if intent == "PERKIRAAN_BELANJA" and ctx.forecast and ctx.forecast.predictions:
        f = ctx.forecast
        baris = [f"Perkiraan pemakaian untuk {_angka(f.targetDate)} (hasil model forecast):"]
        baris += [
            f"- {p.ingredientName} ({p.ingredientCode}): perkiraan pakai {p.predictedQty} {p.unit or ''}, "
            f"stok {_angka(p.currentStock)}, rekomendasi belanja {_angka(p.recommendedRestock)}"
            for p in f.predictions
        ]
        baris += [f"Catatan: {w}" for w in f.warnings]
        return "\n".join(baris)
    return None

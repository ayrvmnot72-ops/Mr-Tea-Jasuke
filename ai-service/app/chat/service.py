import time

from app.chat import prompts
from app.chat.schemas import ChatRequest, ChatResponse, ChatSource
from app.guardrails import rules
from app.intent import classifier

_ENUM = {
    "cek_stok": "CEK_STOK",
    "omzet_penjualan": "OMZET_PENJUALAN",
    "perkiraan_belanja": "PERKIRAAN_BELANJA",
    "sop_panduan": "SOP_PANDUAN",
}


def retrieve(query: str, k: int = 3) -> list:
    """Stub RAG (T10)."""
    return []


def jawab(req: ChatRequest, provider) -> ChatResponse:
    t0 = time.perf_counter()

    def hasil(answer, intent=None, refused=False, sources=(), prov=None):
        return ChatResponse(
            sessionId=req.sessionId, answer=answer, intent=intent, refused=refused,
            sources=list(sources), provider=prov,
            latencyMs=int((time.perf_counter() - t0) * 1000),
        )

    alasan = rules.pra_cek(req.message)
    if alasan:
        return hasil(prompts.SAPAAN if alasan == "sapaan" else prompts.PENOLAKAN, refused=True)

    pred = classifier.predict(req.message)
    label = pred.label
    if label == "di_luar_konteks" or rules.pasca_cek(label, pred.confidence):
        return hasil(prompts.PENOLAKAN, refused=True)

    intent = _ENUM[label]
    if intent == "SOP_PANDUAN":
        if not retrieve(req.message):
            return hasil(prompts.SOP_TIDAK_TAHU, intent)
        raise NotImplementedError("RAG: T10")

    data = prompts.data_untuk(intent, req.context)
    if data is None:
        return hasil(prompts.TIDAK_TERSEDIA[intent], intent)

    history = [t.model_dump() for t in req.history]
    jawaban = provider.generate(prompts.SYSTEM.format(data=data), history, req.message)
    return hasil(jawaban, intent, sources=[ChatSource(type="DATABASE", title="Data toko")], prov=provider.name)

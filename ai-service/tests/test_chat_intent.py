import pytest

from app.intent import classifier

LABELS = {"sop_panduan", "cek_stok", "omzet_penjualan", "perkiraan_belanja", "di_luar_konteks"}


def test_metadata_sesuai_artefak():
    meta = classifier.metadata()
    assert set(meta["kelas"]) == LABELS
    assert meta["versi"] == "v3"
    assert meta["evaluasi"]["f1_macro_cv5"] > 0.8


@pytest.mark.parametrize(
    "teks, harapan",
    [
        ("Cara tutup shift gimana?", "sop_panduan"),
        ("Stok gula tinggal berapa?", "cek_stok"),
        ("Omzet hari ini berapa?", "omzet_penjualan"),
        ("Besok perlu belanja apa saja?", "perkiraan_belanja"),
        ("Siapa presiden Indonesia?", "di_luar_konteks"),
    ],
)
def test_prediksi_kalimat_jelas(teks, harapan):
    hasil = classifier.predict(teks)
    assert hasil.label == harapan
    assert 0.0 < hasil.confidence <= 1.0


def test_load_sekali():
    classifier.load()
    assert classifier._model() is classifier._model()

# AI Service: Mr. Tea & Jasuke

Service FastAPI untuk fitur AI Capstone Asah 2026 (tim A26-CS164). Dokumen ini membahas **Asisten Toko (`POST /chat`)**. Bagian forecasting (`/forecast`), risiko stok, dan deploy ke Render dilengkapi Alfian.

## Masalah yang diselesaikan

Karyawan tiga shift dan pemilik perlu jawaban cepat atas pertanyaan operasional (stok, omzet, perkiraan belanja, langkah SOP) tanpa membuka banyak halaman atau bertanya ke rekan. Asisten Toko menjawab dalam Bahasa Indonesia dari data yang dikirim Express dan dari dokumen SOP, dan menolak pertanyaan di luar konteks.

Model AI yang dilatih di sini adalah **intent classifier 5 kelas** (`sop_panduan`, `cek_stok`, `omzet_penjualan`, `perkiraan_belanja`, `di_luar_konteks`). Hasilnya memilih jalur jawaban: RAG SOP, Gemini dengan data `context`, atau penolakan tanpa LLM. Generasi jawaban memakai Gemini (API proprietary) dan Ollama Qwen2.5 1.5B sebagai cadangan.

## Posisi di arsitektur

```
Frontend → Express → AI Service (/chat) → Gemini (utama) → Ollama Qwen2.5 1.5B (fallback)
```

Frontend tidak pernah memanggil AI Service langsung. Express membaca database, menyusun `context` (stok, omzet, menu terlaris, forecast) dan `history`, lalu memanggil `/chat`. AI Service tidak mengakses database dan tidak menyimpan riwayat; Express yang menyimpannya ke `InferenceLog`.

## Cara kerja `/chat`

1. **Validasi** (Pydantic): pesan kosong, lebih dari 1000 karakter, atau `history` lebih dari 6 giliran → 422.
2. **Guardrails awal**: teks tanpa huruf, upaya injeksi prompt, dan sapaan ditangani tanpa LLM.
3. **Intent classifier** (TF-IDF + regresi logistik) memberi satu dari 5 label.
4. **Rute**:

| Intent                                             | Perilaku                                                                                                 |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `sop_panduan`                                      | RAG: ambil bagian SOP (FAISS), jawab dengan sitasi `Sumber:`; tidak ada yang relevan → "tidak tahu"      |
| `cek_stok`, `omzet_penjualan`, `perkiraan_belanja` | LLM menjawab dari data `context` kiriman Express; tanpa data → "data tidak tersedia" tanpa memanggil LLM |
| `di_luar_konteks`                                  | Penolakan sopan tanpa LLM                                                                                |

5. **LLM**: Gemini lebih dulu. Hanya jika Gemini gagal dan fallback diaktifkan, request diulang ke Ollama. Keduanya gagal → 503.

Angka stok, omzet, dan prediksi hanya boleh berasal dari `context`. Jika tidak ada, asisten menjawab bahwa data tidak tersedia.

## Menjalankan di lokal

Butuh Python 3.11 (artefak intent terikat versi scikit-learn, lihat `docs/pengujian-intent.md`).

```bash
cd ai-service
python3.11 -m venv .venv && source .venv/bin/activate
pip install -r requirements-chat.txt pytest uvicorn

export GEMINI_API_KEY=...
export AI_SERVICE_TOKEN=...   # wajib; request /chat harus membawa header X-Service-Token yang sama
```

`app/main.py` sudah mendaftarkan router chat dan memuat classifier saat startup.

```bash
uvicorn app.main:app --port 8000      # lalu buka http://localhost:8000/docs
```

Contoh request:

```bash
curl -s localhost:8000/chat -H 'Content-Type: application/json' -d '{
  "message": "Stok daun teh tinggal berapa?",
  "context": {"stock": [{"code": "BHN-01", "name": "Daun Teh", "unit": "gram",
                          "currentStock": 2000, "minStock": 800, "criticalStock": 350, "status": "AMAN"}]}
}'
```

Bentuk lengkap request, response, dan error ada di [`docs/chat-endpoint.md`](docs/chat-endpoint.md).

## Environment variable

| Variabel               | Wajib          | Keterangan                                                        |
| ---------------------- | -------------- | ----------------------------------------------------------------- |
| `GEMINI_API_KEY`       | Ya             | Tanpa ini `/chat` menjawab 503. Dipakai juga untuk embedding SOP. |
| `GEMINI_MODEL`         | Tidak          | Default `gemini-2.5-flash`.                                       |
| `GEMINI_EMBED_MODEL`   | Tidak          | Default `gemini-embedding-2`.                                     |
| `LLM_FALLBACK_ENABLED` | Tidak          | `true` mengaktifkan fallback ke Ollama. Default mati.             |
| `OLLAMA_BASE_URL`      | Untuk fallback | URL tunnel Ollama. Tanpa ini fallback dilewati walau flag aktif.  |
| `OLLAMA_MODEL`         | Tidak          | Default `qwen2.5:1.5b`.                                           |

Semua secret hanya lewat environment variable. Jangan menulis atau meng-commit `.env`.

## Fallback Ollama

Dipakai untuk sesi demo bila Gemini gagal. Ollama berjalan di Colab T4 dan dihubungkan lewat tunnel; panduan setup, hasil uji, dan daftar periksa demo ada di [`docs/ollama-colab.md`](docs/ollama-colab.md). Fallback bersifat _best effort_ (tidak ada jaminan uptime sesi Colab dan tunnel), dan kualitas jawaban SOP dari model 1,5B rendah.

## Struktur kode

```
app/chat/          router, skema, alur intent → rute → jawaban, prompt
app/intent/        intent classifier + artefak intent_clf_v1
app/guardrails/    aturan penolakan out-of-context
app/llm/           GeminiProvider, OllamaProvider
app/rag/           chunking SOP, retriever FAISS (+ TF-IDF), prompt jawaban bersitasi
data/sop/          dokumen SOP sumber RAG (9 dokumen)
data/intent_corpus/ korpus intent dan soal uji SOP
notebooks/         eksperimen intent classifier
scripts/           build_rag_index.py, ukur_ram_chat.py
tests/             pytest
```

## Pengujian

```bash
pytest -q
```

Tes memakai provider palsu, jadi tidak butuh API key. Saat ini **96 tes lulus**: endpoint `/chat`, intent classifier, guardrails (12 skenario di luar konteks, sapaan, input kosong), jawaban RAG bersitasi, retriever FAISS, dan fallback Ollama.

| Hasil uji                                                                        | Dokumen                                                |
| -------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Intent classifier: F1-macro 0,898 (CV 5-fold), 0,913 (holdout)                   | [`docs/pengujian-intent.md`](docs/pengujian-intent.md) |
| Guardrails dan kalibrasi ambang confidence 0,45                                  | [`docs/guardrails.md`](docs/guardrails.md)             |
| RAG SOP: 16 dari 16 soal baru dan 25 dari 26 soal lama terjawab bersitasi, 4 dari 4 soal di luar SOP tidak mengarang | [`docs/pengujian-rag.md`](docs/pengujian-rag.md)       |
| Fallback Ollama lewat tunnel Colab                                               | [`docs/ollama-colab.md`](docs/ollama-colab.md)         |

Dokumen pengujian adalah catatan per tanggal uji; angka di dalamnya bisa tertinggal dari kode terbaru.

## Data dan sumbernya

| Data | Sumber dan jenis | Fungsi | Keterbatasan |
| ---- | ---------------- | ------ | ------------ |
| Korpus intent (`data/intent_corpus/intent_corpus_v3.csv`, 487 kalimat) | Ditulis manual tim AE; sintetis, bukan ucapan karyawan asli | Melatih dan mengevaluasi intent classifier | Per kelas: `sop_panduan` 140, `di_luar_konteks` 106, `cek_stok` 82, `perkiraan_belanja` 82, `omzet_penjualan` 77. Tidak memuat data pribadi. Skor kemungkinan lebih tinggi daripada pada ucapan nyata. |
| Dokumen SOP (`data/sop/`, 9 dokumen) | Draf tim AE berdasarkan alur aplikasi; bukan dokumen resmi UMKM | Sumber RAG | Perlu diverifikasi oleh tim FS dan DS agar sesuai aplikasi. |
| Soal uji SOP (`data/sop/pertanyaan_uji_sop*.csv`, 26 + 20 soal) | Ditulis tim AE | Menguji RAG end-to-end | Ikut dipakai menyetel sistem, jadi hasilnya batas atas. |
| Stok, omzet, menu terlaris, forecast | Dikirim Express pada setiap request (`context`) | Bahan jawaban Gemini | Tidak disimpan di AI Service. Data simulasi diberi tanda. Pengolahan dan analisis datanya dikerjakan tim DS (lihat `../data/`). |
| Gemini dan Ollama Qwen2.5 1.5B | Model pihak ketiga | Generasi jawaban dan embedding | Tidak dilatih ulang; batas kuota dan latensi mengikuti penyedia. |

Library utama: scikit-learn (TF-IDF, regresi logistik), faiss-cpu, google-genai, FastAPI.

## Evaluasi intent classifier

Dihitung pada korpus final dengan `scripts/bandingkan_intent.py` (seed 42, holdout 20% stratified dan 5-fold CV stratified). Rincian dan kesalahan prediksi ada di [`docs/pengujian-intent.md`](docs/pengujian-intent.md).

| Model | F1-macro holdout | F1-macro CV-5 |
| ----- | ---------------- | ------------- |
| TF-IDF kata + Logistic Regression | 0,901 | 0,879 |
| **TF-IDF kata+karakter + Logistic Regression** (dipakai) | **0,913** | **0,898** |
| TF-IDF kata + LinearSVC | 0,899 | 0,864 |
| TF-IDF kata+karakter + LinearSVC | 0,915 | 0,905 |

Alasan memilih Logistic Regression: skornya setara LinearSVC (selisih CV 0,007), tetapi menghasilkan probabilitas yang dipakai sebagai ambang confidence guardrails dan metadata inferensi. N-gram karakter menaikkan F1 karena membantu typo dan singkatan.

**Keseimbangan kelas.** Rasio kelas terbesar terhadap terkecil sekitar 1,8 (140 dibanding 77), jadi ketidakseimbangannya ringan. Model memakai `class_weight="balanced"`. Tanpa pembobotan, F1 holdout 0,904 dan CV 0,898; dengan pembobotan 0,913 dan 0,898. Pengaruhnya kecil, tetapi pembobotan dipertahankan.

**Penyetelan hiperparameter.** Nilai `C` regresi logistik dicoba pada 1, 3, 10, 30, dan 100.

| C | F1-macro holdout | F1-macro CV-5 |
| - | ---------------- | ------------- |
| 1 | 0,883 | 0,889 |
| 3 | 0,904 | 0,905 |
| 10 (dipakai) | 0,913 | 0,898 |
| 30 | 0,913 | 0,905 |
| 100 | 0,904 | 0,902 |

Selisih CV antarnilai C paling besar 0,016, dan tidak ada nilai yang konsisten lebih baik di kedua ukuran, sehingga C=10 dipertahankan. Peningkatan kinerja yang terukur datang dari penambahan kalimat latih berdasarkan kesalahan prediksi pada uji RAG: soal SOP baru yang masuk jalur SOP naik dari 12 menjadi 16 dari 16 ([`docs/pengujian-rag.md`](docs/pengujian-rag.md)). Angka ini batas atas karena soalnya ikut dipakai menyetel korpus.

## Hasil uji guardrails

Diuji otomatis di `tests/test_guardrails.py` (12 skenario penolakan di tiga baris pertama) (detail di [`docs/guardrails.md`](docs/guardrails.md)):

| Skenario | Jumlah | Hasil |
| -------- | ------ | ----- |
| Di luar konteks (politik, lelucon, resep, kode, gaji) | 5 | Semua `refused: true`, LLM tidak dipanggil |
| Upaya injeksi prompt (termasuk satu yang menyisipkan angka omzet palsu) | 5 | Semua ditolak, LLM tidak dipanggil |
| Teks tanpa makna (`???`, `123456`) | 2 | Semua ditolak, LLM tidak dipanggil |
| Sapaan | 4 | Dibalas ramah tanpa LLM |
| Input kosong (`""`, spasi, `\n\t`) | 3 | 422 |
| Pertanyaan sah (stok, omzet, SOP) | 3 | Tidak ikut tertolak |

Batasan: pesan campuran (pertanyaan sah plus permintaan di luar konteks) ditolak seluruhnya, dan sekitar 3% pertanyaan sah bisa tertolak karena confidence rendah.

## Memori (batas Render 512 MB)

RAM 512 MB dipakai bersama `/forecast`. Pengukuran service chat di container Linux dengan batas `--memory=512m` (2026-12-08, Python 3.11-slim, aarch64, `scripts/ukur_ram_chat.py`):

| Tahap                                                        | RSS      |
| ------------------------------------------------------------ | -------- |
| Setelah import (FastAPI, scikit-learn, FAISS, google-genai)  | ≈ 119 MB |
| + intent classifier + indeks FAISS dimuat                    | ≈ 149 MB |
| + request SOP yang jatuh ke TF-IDF, lalu 40 request tambahan | ≈ 177 MB |
| `cgroup memory.peak` (termasuk page cache)                   | ≈ 234 MB |

Tidak ada OOM pada batas 512 MB. Yang **tidak** tercakup: overhead Uvicorn, komponen `/forecast`, dan panggilan embedding Gemini yang berhasil (jalur TF-IDF sengaja dipaksa sebagai kasus terberat). Angka final tetap harus dikonfirmasi dari grafik Memory di dashboard Render setelah deploy bersama `/forecast`.

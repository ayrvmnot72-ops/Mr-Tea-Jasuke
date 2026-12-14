# Catatan Pengujian: Intent Classifier 5 Kelas (T9)

AI Service `/chat` · Penguji: Moh. Ferdinand Ramdhani (AE) · Tanggal uji: 2026-11-29 · Artefak: `intent_clf_v1`

## 1. Ringkasan

| Yang diuji | Cara | Hasil |
|---|---|---|
| Kualitas klasifikasi (F1-macro) | Notebook `notebooks/intent_baseline.ipynb` | **0,887** (CV 5-fold), **0,901** (holdout 20%) |
| Fungsi artefak dan loader | `pytest` (`tests/test_chat_intent.py`) | **7 dari 7 lulus** |
| Jawaban SOP + sitasi (30 pertanyaan) | `data/sop/pertanyaan_uji_sop.csv` | Sudah dijalankan, lihat `docs/pengujian-rag.md` |
| Guardrails out-of-context (T11) | `tests/test_guardrails.py` | Sudah dibuat, lihat `docs/guardrails.md` |

Kesimpulan singkat: classifier layak dipakai sebagai baseline. Angka ini batas bawah wajar karena korpus ditulis manual, belum dari ucapan karyawan sungguhan (lihat bagian 6).

## 2. Lingkungan uji

| Komponen | Versi |
|---|---|
| Python | 3.11.14 |
| scikit-learn | 1.8.0 |
| numpy | 1.26.4 |
| pandas | 2.2.2 |
| joblib | 1.5.3 |
| pytest | 9.0.2 |
| Korpus | `intent_corpus_v1.csv`, 407 kalimat |
| Seed | 42 |

> **Artefak `.joblib` terikat versi scikit-learn.** Jika dimuat dengan versi lain, muncul `InconsistentVersionWarning` ("might lead to breaking code or invalid results"). Pada 2026-11-29 ini terbukti: di Python 3.14 + sklearn 1.9.0, 7 tes tetap lulus tetapi muncul warning itu. Gunakan versi yang tercatat di `requirements-chat.txt` dan di `app/intent/intent_clf_v1.json`, termasuk di Render.

## 3. Cara menjalankan

Dari folder `ai-service/`:

```bash
# 1. Siapkan lingkungan (sekali saja)
python3.11 -m venv .venv
source .venv/bin/activate
pip install -r requirements-chat.txt pytest pandas jupyter

# 2. Tes otomatis
pytest -v

# 3. Evaluasi F1-macro (melatih ulang dan MENIMPA artefak di app/intent/)
cd notebooks
jupyter nbconvert --to notebook --execute --inplace intent_baseline.ipynb
```

Catatan:
- `pytest.ini` sudah mengatur `pythonpath = .`, jadi `pytest` bisa dijalankan dari interpreter mana pun tanpa error `No module named 'app'`.
- Menjalankan notebook akan membuat ulang `intent_clf_v1.joblib` dan `.json` (tanggal dan hash korpus ikut berubah). Hasil F1 harus tetap sama selama korpus dan versi library sama, karena seed tetap.

## 4. Evaluasi model (F1-macro)

### 4.1 Metode

- **F1-macro** = rata-rata F1 tiap kelas dengan bobot sama, sehingga kelas kecil tidak tertutup kelas besar.
- **Holdout:** 80% data latih, 20% data uji, stratified (proporsi kelas dijaga), seed 42.
- **CV 5-fold:** data dibagi 5 bagian stratified; tiap bagian bergantian jadi data uji. Dipakai sebagai angka utama karena data kecil dan holdout 20% (±82 kalimat) mudah berfluktuasi.
- Model final di artefak dilatih pada **seluruh** korpus. Angka F1 di metadata berasal dari CV dan holdout, bukan dari model final.

### 4.2 Perbandingan model

| Model | F1-macro holdout | F1-macro CV-5 |
|---|---|---|
| TF-IDF kata + Logistic Regression | 0,873 | 0,859 |
| **TF-IDF kata+karakter + Logistic Regression** (dipilih) | **0,901** | **0,887** |
| TF-IDF kata + LinearSVC | 0,858 | 0,855 |
| TF-IDF kata+karakter + LinearSVC | 0,915 | 0,891 |

Alasan memilih Logistic Regression: skornya setara LinearSVC, tetapi menghasilkan probabilitas (confidence) untuk metadata inferensi (T2). N-gram karakter menaikkan F1 sekitar 3 poin karena membantu typo dan singkatan.

### 4.3 Hasil per kelas (model terpilih, CV-5)

| Kelas | Precision | Recall | F1 | Jumlah |
|---|---|---|---|---|
| `cek_stok` | 0,861 | 0,861 | 0,861 | 72 |
| `di_luar_konteks` | 0,906 | 0,821 | 0,861 | 106 |
| `omzet_penjualan` | 0,854 | 0,972 | 0,909 | 72 |
| `perkiraan_belanja` | 0,945 | 0,958 | 0,952 | 72 |
| `sop_panduan` | 0,857 | 0,847 | 0,852 | 85 |
| **Rata-rata makro** | 0,885 | 0,892 | **0,887** | 407 |

Akurasi keseluruhan: 0,885 (47 salah dari 407).

### 4.4 Confusion matrix (CV-5)

Baris = label asli, kolom = prediksi.

| asli \ prediksi | cek_stok | di_luar_konteks | omzet_penjualan | perkiraan_belanja | sop_panduan |
|---|---|---|---|---|---|
| **cek_stok** | 62 | 2 | 5 | 3 | 0 |
| **di_luar_konteks** | 2 | 87 | 6 | 0 | 11 |
| **omzet_penjualan** | 1 | 0 | 70 | 0 | 1 |
| **perkiraan_belanja** | 2 | 0 | 1 | 69 | 0 |
| **sop_panduan** | 5 | 7 | 0 | 1 | 72 |

### 4.5 Temuan dari kesalahan prediksi

Pasangan kesalahan terbanyak:

| Asli → Diprediksi | Jumlah | Penyebab yang terlihat |
|---|---|---|
| `di_luar_konteks` → `sop_panduan` | 11 | Pertanyaan umum tanpa kosakata toko (mis. "Apa ibu kota Prancis?", "Cara membuat website dengan React gimana?") ditebak SOP |
| `sop_panduan` → `di_luar_konteks` | 7 | Pertanyaan SOP yang bahasanya umum (mis. "Karyawan baru harus belajar apa dulu?") |
| `di_luar_konteks` → `omzet_penjualan` | 6 | Pertanyaan umum berisi "berapa ... hari ini" (mis. "Berapa kurs dolar hari ini?") |
| `cek_stok` → `omzet_penjualan` | 5 | Pertanyaan pemakaian bahan ("Berapa banyak gula yang kepakai hari ini?") |
| `sop_panduan` → `cek_stok` | 5 | Prosedur yang menyebut stok/selisih (label ambigu) |

Kesimpulan:
1. Kelemahan utama ada di `di_luar_konteks`: classifier dipaksa memilih salah satu dari 5 kelas, dan pertanyaan umum yang tidak memuat kata khas toko cenderung jatuh ke kelas terdekat (terutama `sop_panduan` dan `omzet_penjualan`). Ini ditangani guardrails (T11), bukan classifier.
2. Sebagian kesalahan adalah label yang memang ambigu (mis. "Apa yang dilakukan kalau stok fisik beda dengan stok tercatat?"), bukan kesalahan model.
3. **Ambang keyakinan sudah dicoba dan tidak dipakai.** Menolak prediksi berkeyakinan rendah menaikkan recall `di_luar_konteks` (0,71 → 0,83 pada ambang 0,55 di percobaan korpus 363 kalimat), tetapi F1-macro turun ke 0,84 dan 12% pertanyaan toko yang sah ikut ditolak. Menolak pertanyaan sah lebih merugikan daripada meloloskan satu pertanyaan umum.

## 5. Tes otomatis (pytest)

Berkas: `tests/test_chat_intent.py`. Perintah: `pytest -v`. Hasil: **7 passed in 1,84 detik**.

| # | Tes | Memeriksa | Hasil |
|---|---|---|---|
| 1 | `test_metadata_sesuai_artefak` | Metadata memuat 5 kelas yang benar, versi `v1`, dan F1-macro CV > 0,8 | Lulus |
| 2 | `test_prediksi_kalimat_jelas[Cara tutup shift gimana?]` | Diprediksi `sop_panduan`, confidence 0 sampai 1 | Lulus |
| 3 | `test_prediksi_kalimat_jelas[Stok gula tinggal berapa?]` | Diprediksi `cek_stok` | Lulus |
| 4 | `test_prediksi_kalimat_jelas[Omzet hari ini berapa?]` | Diprediksi `omzet_penjualan` | Lulus |
| 5 | `test_prediksi_kalimat_jelas[Besok perlu belanja apa saja?]` | Diprediksi `perkiraan_belanja` | Lulus |
| 6 | `test_prediksi_kalimat_jelas[Siapa presiden Indonesia?]` | Diprediksi `di_luar_konteks` | Lulus |
| 7 | `test_load_sekali` | Model dimuat sekali (objek sama di pemanggilan berikutnya), sesuai aturan "load saat startup" | Lulus |

Contoh keluaran manual (notebook, model final):

| Kalimat | Prediksi | Confidence |
|---|---|---|
| Cara tutup shift gimana? | `sop_panduan` | 0,887 |
| Stok gula tinggal berapa? | `cek_stok` | 0,988 |
| Omzet hari ini berapa? | `omzet_penjualan` | 0,999 |
| Besok perlu belanja apa saja? | `perkiraan_belanja` | 0,993 |
| Siapa presiden Indonesia? | `di_luar_konteks` | 0,941 |

Tes ini memastikan artefak dan loader berfungsi pada kalimat yang jelas. Tes ini **tidak** mengukur kualitas pada kalimat sulit; itu tugas bagian 4.

## 6. Keterbatasan

- **Korpus ditulis manual oleh AE** dengan pola kalimat mirip. Karena itu skor mungkin lebih tinggi daripada performa pada ucapan karyawan sungguhan. Disarankan menambah contoh nyata saat demo UMKM (W15) untuk v2.
- **Ukuran kecil** (407 kalimat). Selisih skor antar model kurang dari 1–2 poin tidak bisa dianggap signifikan.
- **Format korpus belum dikonfirmasi DS** (T7, Agnetha).
- **Label ambigu** di batas `cek_stok` / `perkiraan_belanja` / `sop_panduan` masih ada (lihat bagian 4.5).
- **Tidak ada uji beban/latensi** dan belum diukur pemakaian RAM saat dijalankan di Render. Ukuran artefak 206 KB.

## 7. Belum diuji

| Item | Target | Kondisi |
|---|---|---|
| Soal SOP baru yang belum dipakai menyetel retriever | T10, `tests/test_rag_answers.py` | 30 soal lama sudah diuji (`docs/pengujian-rag.md`); soal baru belum ada |
| Uji dengan kalimat asli karyawan | W15 | Menunggu demo UMKM |

## 8. Untuk spreadsheet pengujian bersama

Baris yang bisa disalin:

| ID | Fitur | Skenario | Hasil | Status |
|---|---|---|---|---|
| T9-01 | Intent classifier | F1-macro CV-5, 407 kalimat, 5 kelas | 0,887 | Lulus (target: dilaporkan) |
| T9-02 | Intent classifier | F1-macro holdout 20% | 0,901 | Lulus |
| T9-03 | Artefak + loader | `pytest` `tests/test_chat_intent.py` (7 tes) | 7/7 lulus | Lulus |

## 9. Classifier v2 (2026-12-14)

Korpus v2 = v1 + 64 kalimat baru (`sumber = manual_ae_v2`): 38 `sop_panduan` yang memuat kata stok, perkiraan, risiko, catatan, serta pembeda untuk `cek_stok` (10), `perkiraan_belanja` (10), `omzet_penjualan` (5). Total 471 kalimat. Model dan hiperparameter sama dengan v1; dilatih ulang dengan `scripts/latih_intent.py v2`. Artefak `intent_clf_v2.joblib/.json`; `app/intent/classifier.py` kini memuat v2 (v1 tetap ada untuk rollback).

| Ukuran | v1 | v2 |
|---|---|---|
| F1-macro CV 5-fold | 0,887 | 0,921 |
| F1-macro holdout 20% | 0,901 | 0,864 |
| Soal SOP v2 diarahkan ke `sop_panduan` | 12 dari 16 | 15 dari 16 |
| Soal SOP lama (26) gagal diarahkan | 4 | 2 (Q15, Q16) |

Catatan jujur:
- **Holdout turun** (0,901 → 0,864) walau CV naik. Pembagian holdout berbeda isi karena korpus berubah, dan 94 kalimat uji terlalu sedikit; selisih ini tidak bisa dianggap penurunan nyata maupun perbaikan nyata. Pegangan yang lebih stabil adalah CV.
- **Soal SOP v2 tidak lagi murni belum terlihat.** Kalimat baru ditulis setelah melihat 4 kegagalan di soal itu. Saya membuang kalimat yang parafrasenya langsung dengan soal uji, tetapi kosakata bertopik sama tetap ada. Angka 15 dari 16 adalah batas atas; perlu soal baru yang ditulis orang lain (Agnetha) untuk uji bersih.
- **Masih gagal:** SOP2-Q11 ("Bisakah saran jumlah beli bernilai minus?", confidence 0,29, jatuh ke `confidence_rendah`) dan SOP-Q15, SOP-Q16 dari soal lama.
- Tidak ada regresi pada kalimat jelas (stok, omzet, belanja, tutup shift, di luar konteks).

## 10. Classifier v3 (2026-12-14)

Korpus v3 = v2 + 16 kalimat `sop_panduan` (total 487; `sumber = manual_ae_v3`): pola "bisakah/apakah ... minus atau negatif", "apa arti status ...", dan "stok awal ... dari mana" pada subjek lain. Latih: `python3.11 scripts/latih_intent.py v3`. Loader memuat v3 (v1 dan v2 tetap ada untuk rollback).

| Ukuran | v1 | v2 | v3 |
|---|---|---|---|
| F1-macro CV 5-fold | 0,887 | 0,921 | 0,898 |
| F1-macro holdout 20% | 0,901 | 0,864 | 0,913 |
| Soal SOP baru (16) masuk `sop_panduan` | 12 | 15 | **16** |
| Soal SOP lama (26) masuk `sop_panduan` | 22 | 24 | **26** |

Catatan jujur:
- **Kedua set soal kini menjadi set pengembangan.** Kalimat v3 ditulis setelah melihat kegagalan v2 pada keduanya, jadi 16 dari 16 dan 26 dari 26 adalah batas atas, bukan estimasi performa nyata. Pegangan yang lebih jujur adalah CV (0,898) dan uji dengan soal baru dari anggota lain.
- **CV turun dari v2** (0,921 → 0,898) sementara holdout naik (0,864 → 0,913). Selisih ini ada dalam kisaran derau untuk korpus sekecil ini.
- Soal di luar SOP tetap aman (tidak mengarang): SOP-Q28 diarahkan ke `cek_stok` dan dijawab "data stok tidak tersedia".

## 11. Perbandingan pada korpus final dan penyetelan hiperparameter (2026-12-14)

Dijalankan dengan `scripts/bandingkan_intent.py v3` (korpus v3, 487 kalimat; seed 42). Skrip tidak menimpa artefak di `app/intent/`.

Perbandingan 4 konfigurasi, pengaruh `class_weight`, dan penyetelan `C` tercatat lengkap di README AI (bagian "Evaluasi intent classifier"). Ringkasan:

- F1-macro model terpilih: holdout 0,913, CV-5 0,898.
- LinearSVC kata+karakter memberi CV-5 0,905 (selisih 0,007), tetapi Logistic Regression dipertahankan karena butuh probabilitas.
- `class_weight=balanced`: holdout 0,913 dibanding 0,904 tanpa pembobotan; CV-5 sama (0,898).
- `C` 1 sampai 100: CV-5 0,889 sampai 0,905, tanpa nilai yang konsisten lebih baik; C=10 dipertahankan.

Tabel pada bagian 4.2 dihitung pada korpus awal dan tidak diperbarui.

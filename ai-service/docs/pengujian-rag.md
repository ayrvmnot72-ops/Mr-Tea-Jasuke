# Pengujian RAG SOP (T10)

AI Service `/chat`, rute `sop_panduan` · Penguji: Moh. Ferdinand Ramdhani (AE) · Tanggal uji: 2026-12-03 · Model: `gemini-2.5-flash`

## 1. Ringkasan

| Yang diuji | Cara | Hasil |
|---|---|---|
| Pemotongan SOP | `tests/test_rag_answers.py` | 33 chunk (per bagian `##`) dari 9 dokumen |
| Retrieval, tingkat bagian | 26 soal "dijawab", k=5 | **26 dari 26** bagian yang benar ikut terambil |
| Jawaban SOP bersitasi, ujung ke ujung | 30 soal `pertanyaan_uji_sop.csv` lewat `POST /chat` dengan Gemini asli | **22 dari 26** soal terjawab dengan sitasi, **4 dari 26** salah arah oleh classifier |
| Soal yang harus "tidak tahu" | Q27–Q30 | **4 dari 4 tidak mengarang** (1 dijawab "tidak tahu" oleh RAG, 3 ditolak guardrails) |
| `pytest` | seluruh `tests/` | **62 lulus** |

Target T10 (≥10 pertanyaan SOP terjawab dengan sitasi) tercapai: 22 jawaban, semuanya membawa `sources` bertipe `SOP_DOCUMENT` dan baris `Sumber:`.

## 2. Cara kerja

1. `app/rag/chunking.py` memotong tiap dokumen `data/sop/sop-*.md` per bagian `##` dan membawa `doc_id`, `title`, `section`.
2. `retrieve(query, k=5)` mengambil bagian paling mirip. Sementara memakai TF-IDF (karakter 3-5 gram) di `app/rag/retriever_tfidf.py`. Normalisasi: awalan umum dibuang ("menutup" = "tutup") dan "teh" disamakan dengan "tea".
3. `app/rag/prompting.py` menomori sumber `[1]`, `[2]` dan menginstruksikan Gemini menjawab hanya dari sumber. Jika sumber tidak memuat jawaban, Gemini membalas `TIDAK_TAHU`.
4. Penanda `[n]` dihapus dari jawaban, lalu ditambahkan baris `Sumber: <judul> (<bagian>)`. `sources` hanya berisi bagian yang dikutip (semua bila tidak ada penanda).
5. Retrieval kosong atau balasan `TIDAK_TAHU` menghasilkan "tidak tahu" tanpa sumber.

## 3. Hasil 30 soal (Gemini asli)

Semua panggilan HTTP 200. Latensi jalur SOP sekitar 0,4–1,3 detik per jawaban.

| Kelompok | Soal | Jumlah |
|---|---|---|
| Dijawab dari SOP dengan sitasi | Q01, 02, 04–11, 13, 14, 17–26 | 22 |
| Salah arah oleh intent classifier | Q03, Q15 (→ `CEK_STOK`), Q16 (→ `PERKIRAAN_BELANJA`), Q12 (→ ditolak di luar konteks) | 4 |
| Harus "tidak tahu", dijawab "tidak tahu" oleh RAG | Q30 | 1 |
| Harus "tidak tahu", ditolak guardrails (tidak mengarang) | Q27, Q28, Q29 | 3 |

Angka pada jawaban takaran diperiksa terhadap dokumen sumber: Q19 (6 liter), Q20 (14 menit), Q21 (500 ml), Q22 (garam), Q23 (gula sedang 40–45 ml + 205–210 ml air tea), Q24 (50 ml + 200 ml + 3 potong jeruk nipis). Jawaban lain dibaca sekilas dan perlu ditinjau ulang oleh Agnetha atau pemilik SOP.

## 4. Masalah yang ditemukan dan perbaikannya

| Masalah | Perbaikan |
|---|---|
| Penanda gabungan `[1, 2]` tidak terhapus dari jawaban | Regex kutipan menangani `[1, 2]`, dengan tes. Tanda baca sisa (`500 ml,.`) dirapikan |
| "menutup shift" tidak cocok dengan bagian "Langkah tutup shift" | Pembuangan awalan umum (hit@3 tingkat dokumen 23 → 26 dari 26) |
| **Q23 dijawab salah**: bagian "Tea" tidak terambil, Gemini memakai takaran Milk Tea (50 ml + 200 ml) | Sinonim teh/tea dan k=3 → 5 sehingga bagian "Tea" masuk konteks. Setelah itu dijawab benar. Aturan prompt "jangan menyamakan item lain" saja **tidak cukup** |
| Metrik hit@3 tingkat dokumen menutupi kegagalan Q23 | Tes retrieval kini tingkat bagian (`dokumen_sumber` + `bagian`), ambang ≥ 95% |

## 5. Batasan yang diketahui

- **Salah arah classifier (4 dari 26 = 15%).** Pertanyaan SOP yang menyinggung stok, perkiraan belanja, atau istilah "toleransi selisih" bisa masuk intent lain atau ditolak. Ini batas `intent_clf_v1`, bukan RAG. Opsi: tambah kalimat SOP bertema stok/belanja ke korpus intent (perlu Agnetha, dan soal uji ini jangan ikut dipakai melatih agar evaluasi tetap jujur), atau alihkan ke retrieval SOP bila intent berbasis data tidak punya data.
- **Evaluasi pada soal yang sama dengan yang dipakai menyetel retriever** (normalisasi awalan, sinonim, k). Angka 26 dari 26 optimistis. Perlu soal uji baru yang belum pernah dilihat.
- **Q27–Q29 ditolak dengan pesan "di luar konteks"**, bukan "tidak tahu SOP". Tidak ada jawaban karangan, tetapi pesannya kurang tepat untuk pertanyaan yang sebenarnya dalam konteks.
- **Retriever TF-IDF kini hanya fallback.** Retriever utama adalah FAISS (bagian 6). Bila `app/rag/index.py` milik Alfian nanti dipakai, cukup ganti satu import di `app/chat/service.py`, asalkan signature `retrieve(query, k) -> list[Source]` dan bentuk `Source` (`doc_id`, `title`, `section`, `text`, `score`) tetap.
- Jawaban SOP yang panjang (langkah bernomor) dikembalikan Gemini sebagai teks biasa; format tampilan diatur frontend.

## 6. Retriever semantik FAISS (J22)

Tanggal uji: 2026-12-05 · Embedding: `gemini-embedding-2` (768 dimensi) · Index: `app/rag/sop_index.faiss` (33 chunk, `IndexFlatIP`, vektor ter-normalisasi sehingga skor = cosine).

**Cara kerja.** `scripts/build_rag_index.py` meng-embed tiap chunk (`title: <judul> - <bagian> | text: <isi>`) dan menulis index plus `sop_index.json` (model, dimensi, hash chunk). Saat startup index dimuat sekali. Query di-embed dengan awalan `task: search result | query: ...` (model ini tidak memakai `task_type`). Index hilang, basi (hash chunk berbeda), atau panggilan embedding gagal ⇒ jatuh ke TF-IDF. Setiap teks dibungkus `Content` sendiri karena `gemini-embedding-2` menggabungkan daftar string menjadi satu vektor (dites di `test_embed_satu_content_per_teks`).

**Kalibrasi `MIN_SCORE` = 0,67.** Query di luar topik (cuaca, presiden, resep, `asdfgh`) memberi skor 0,55–0,62. Jawaban benar peringkat 1 memberi minimal 0,72 (median 0,79). Soal "tidak tahu" yang masih dalam topik (Q27–Q30) 0,65–0,74 tumpang tindih dengan yang relevan, jadi penentuannya tetap oleh Gemini (`TIDAK_TAHU`) dan guardrails.

| Metrik (26 soal "dijawab") | TF-IDF | FAISS |
|---|---|---|
| hit@5 tingkat bagian | 26 | 25 |
| hit@1 tingkat bagian | n/a | 23 |

Perbandingan ini **tidak adil bagi FAISS**: TF-IDF disetel (awalan, sinonim, k) pada soal yang sama, FAISS tidak disetel sama sekali. Satu soal meleset: Q11 ("Kapan catatan wajib diisi saat tutup shift?"), bagian "Selisih dan toleransi" tidak masuk 5 teratas, sehingga dijawab "tidak tahu" (tidak mengarang).

**Ujung ke ujung dengan Gemini asli (`POST /chat`, 30 soal):**

| Kelompok | Hasil |
|---|---|
| Dijawab dengan sitasi | 20 soal langsung; Q23 benar 4 dari 5 kali |
| Salah arah oleh classifier | Q03, Q15, Q16, Q12 (sama dengan sebelumnya, bukan urusan retriever) |
| Retrieval meleset | Q11 |
| Harus "tidak tahu" | Q27–Q29 ditolak guardrails, Q30 dijawab "tidak tahu". Tidak ada yang mengarang |

Total ±21 dari 26 soal terjawab (sebelumnya 22 dengan TF-IDF yang disetel pada soal ini). Jadi angka J22 tidak lebih baik dari TF-IDF pada set ini; keuntungannya ada pada ketahanan terhadap parafrase dan tidak perlu tambalan manual, yang belum terukur karena belum ada soal baru.

**Batasan baru.**
- Q23 (takaran teh) kadang dijawab "tidak tahu" oleh Gemini walau retrieval benar (bagian "Tea", skor 0,837 di peringkat 1): 1 dari 5 percobaan. Variasi jawaban Gemini (suhu 0,2), bukan retrieval.
- Memanggil `/chat` beruntun terlalu rapat membuat sebagian panggilan Gemini gagal sesaat (5 dari 30 pada percobaan pertama, semua berhasil saat diulang).
- Tiap query SOP kini membawa satu panggilan embedding (latensi jalur SOP naik, 1,2–5,7 detik per jawaban, belum dipisah dari variasi Gemini). Bila gagal, jatuh ke TF-IDF.
- Ubah isi `data/sop/` ⇒ jalankan ulang `scripts/build_rag_index.py` dan komit index. `test_index_terkomit_sesuai_chunk_saat_ini` gagal bila lupa.
- Perlu soal uji baru yang tidak dipakai menyetel apa pun untuk membandingkan FAISS dan TF-IDF secara adil.


## Pemakaian memori (2026-12-14)

Diukur dengan `scripts/ukur_ram_chat.py` di container `python:3.11-slim` berbatas 512 MB (kasus terberat: embedding gagal sehingga TF-IDF ikut dibangun, Gemini dipalsukan).

| Tahap | RSS |
|---|---|
| fastapi + testclient | 46 MB |
| import router chat (sklearn, faiss, genai) | 120 MB |
| classifier dimuat | 131 MB |
| indeks FAISS dimuat | 151 MB |
| request SOP pertama (TF-IDF dibangun) | 176 MB |
| setelah 40 request tambahan | 179 MB |

Puncak proses 179 MB; `memory.peak` cgroup 250 MB (termasuk page cache). Sisa untuk `/forecast` sekitar 260 MB bila dihitung dari RSS puncak, lebih sempit bila Render menghitung cache. Belum diukur: panggilan Gemini yang berhasil, dan dependensi `/forecast` (milik Alfian) yang berjalan bersamaan.

## Uji soal baru v2 (2026-12-14)

Soal baru yang belum pernah dipakai menyetel retriever: `data/sop/pertanyaan_uji_sop_v2.csv` (16 dijawab, 4 harus "tidak tahu"). Dijalankan dengan `scripts/uji_sop_v2.py` lewat `/chat` dengan retriever dan Gemini asli. Jawaban dibaca manual; kolom `kata_kunci` hanya bantuan.

| Hasil | Jumlah |
|---|---|
| Soal dijawab, jawaban benar dan bersitasi | **12 dari 16** (75%) |
| Soal dijawab, salah arah oleh classifier | 4 (Q03, Q06, Q10, Q11) |
| Soal "tidak tahu", tidak mengarang | **4 dari 4** |

Kegagalan semuanya di classifier, bukan di retriever atau Gemini: Q03 (catatan barang masuk) ke `cek_stok`, Q10 (kolom Risiko habis) ke `perkiraan_belanja`, Q06 dan Q11 ditolak sebagai di luar konteks. Penyebabnya kata yang mirip intent lain (stok, perkiraan, minus). Q15 ditandai "TIDAK" oleh kata kunci, tetapi jawabannya benar (garam setelah mendidih); itu kelemahan kata kunci. Q17 dan Q18 ditolak sebagai di luar konteks, bukan dijawab "tidak tahu SOP"; keduanya aman.

Angka 75% lebih jujur daripada 26 dari 26 pada soal lama. Perbaikan yang disarankan: tambah contoh `sop_panduan` yang memuat kata stok, perkiraan, dan catatan ke korpus intent v2 (setelah demo UMKM, dengan kalimat asli karyawan). Catatan lain: SOP-02 masih menulis pesanan belum bisa dibatalkan, padahal frontend sudah punya tombol batalkan pesanan; isi SOP perlu dicek ke Fitri dan Agnetha.

## Uji ulang ujung ke ujung dengan classifier v3 (2026-12-14)

Dijalankan dengan `scripts/uji_sop_v2.py` (opsi `UJI_JEDA_DETIK=6` agar tidak terkena batas laju Gemini). Jawaban dibaca manual.

| Set | Dijawab benar dan bersitasi | Soal "tidak tahu" tidak mengarang |
|---|---|---|
| Soal baru (20) | **16 dari 16** (sebelumnya 12) | 4 dari 4 |
| Soal lama (30) | **25 dari 26** (sebelumnya 22) | 4 dari 4 |

Satu soal tersisa, SOP-Q23 (takaran teh tanpa tingkat gula): retriever selalu mengambil bagian "Tea" di urutan pertama, tetapi Gemini sesekali membalas `TIDAK_TAHU` (1 dari 6 pengulangan lewat `/chat`; 4 dari 4 saat dipanggil langsung). Ini kegagalan yang aman (tidak mengarang) dan bersifat acak, bukan salah arah classifier. Pada putaran pertama sebagian soal lama sempat gagal dengan "Asisten sedang tidak tersedia" karena batas laju Gemini pada banyak request beruntun, bukan karena logika.

Catatan: kedua set kini menjadi set pengembangan (lihat `docs/pengujian-intent.md` bagian 10), sehingga angka ini adalah batas atas.

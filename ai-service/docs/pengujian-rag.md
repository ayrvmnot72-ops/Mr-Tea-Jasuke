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
- **Retriever TF-IDF bersifat sementara.** `index.py` milik Alfian dapat menggantikannya dengan satu perubahan import di `app/chat/service.py`, asalkan signature `retrieve(query, k) -> list[Source]` dan bentuk `Source` (`doc_id`, `title`, `section`, `text`, `score`) disepakati.
- Jawaban SOP yang panjang (langkah bernomor) dikembalikan Gemini sebagai teks biasa; format tampilan diatur frontend.

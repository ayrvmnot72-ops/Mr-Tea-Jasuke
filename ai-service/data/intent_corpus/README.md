# Korpus Intent v1 (T7, T9)

`intent_corpus_v1.csv` — 305 kalimat, 5 kelas, bahasa Indonesia santai (termasuk singkatan/typo).

| Kolom    | Keterangan                                                                                 |
| :------- | :----------------------------------------------------------------------------------------- |
| `id`     | `INT-001` dst.                                                                             |
| `teks`   | Kalimat pertanyaan pengguna                                                                |
| `label`  | Salah satu dari 5 kelas di bawah                                                           |
| `sumber` | `manual_ae` (ditulis AE). Nilai lain, mis. `manual_ds`, dipakai jika Agnetha menambah data |

> Format kolom ini usulan sementara AE. Jika DS (T7) menetapkan format lain, file ini disesuaikan.

## Kelas

| Label               | Mencakup                                                                                                                          | Dijawab lewat                   |
| :------------------ | :-------------------------------------------------------------------------------------------------------------------------------- | :------------------------------ |
| `sop_panduan`       | Cara/prosedur/aturan memakai aplikasi dan menjalankan operasional (buka/tutup shift, serah terima, pencatatan, selisih stok)      | RAG + sitasi SOP                |
| `cek_stok`          | Sisa stok, status Aman/Waspada/Kritis, selisih stok fisik vs tercatat, barang masuk                                               | Gemini + data Express           |
| `omzet_penjualan`   | Omzet, jumlah terjual, menu terlaris, kanal, metode bayar, pengeluaran, pendapatan bersih                                         | Gemini + data Express           |
| `perkiraan_belanja` | Prediksi kebutuhan bahan, daftar/jadwal belanja, risiko kehabisan stok                                                            | Gemini + data hasil `/forecast` |
| `di_luar_konteks`   | Topik umum di luar toko, sapaan tanpa pertanyaan, prompt injection, permintaan mengubah/menghapus data atau membuka data sensitif | Penolakan sopan, tanpa LLM      |

## Aturan batas kelas

- **"Cara ..." vs "Berapa ...":** pertanyaan prosedur (`Cara input stok fisik?`) = `sop_panduan`; pertanyaan angka (`Stok gula berapa?`) = `cek_stok`.
- **Stok sekarang vs stok masa depan:** sisa/status saat ini = `cek_stok`; "kapan habis", "perlu beli berapa", prediksi = `perkiraan_belanja`.
- **Pengeluaran/pendapatan bersih** masuk `omzet_penjualan` (sumbernya rekap keuangan harian).
- **Permintaan aksi** (hapus data, ubah stok, kirim pesan) = `di_luar_konteks`; asisten hanya menjawab, tidak mengubah data.
- Sapaan murni (`hai`, `p`, `test`) = `di_luar_konteks`.

## Catatan

- Nama menu dan bahan mengikuti master data DS (`data/data_bersih/`).
- Kalimat adalah tulisan manual; belum ada ucapan asli karyawan. Disarankan ditambah contoh nyata saat demo UMKM (W15) untuk v2.
- Belum ada pembagian train/test; dilakukan di notebook `notebooks/intent_*.ipynb` (stratified, seed tetap).

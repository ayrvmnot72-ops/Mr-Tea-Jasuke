# Korpus Intent v1 (T7, T9)

`intent_corpus_v1.csv` — 407 kalimat, 5 kelas (72–106 per kelas; `di_luar_konteks` paling banyak karena topiknya paling beragam), bahasa Indonesia santai (termasuk singkatan/typo).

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
- Istilah shift: pengguna bisa menyebut "Shift 1/2/3" (dataset DS) atau "pagi/siang/malam" (aplikasi). Keduanya ada di korpus.
- Intent menilai maksud pertanyaan, bukan fitur yang tersedia. Pertanyaan tentang pengeluaran, pendapatan bersih, cash/QRIS, atau potongan Shopee tetap `omzet_penjualan` (datanya ada di dataset DS). Pertanyaan prosedur yang belum ada di SOP (mis. pencatatan pembayaran) tetap `sop_panduan`; RAG yang menjawab "tidak tahu".
- Istilah stok di aplikasi: Aman, Hampir habis, Habis. Aman/Waspada/Kritis adalah kolom Risiko habis dari perkiraan model. Pengguna sering mencampurnya, jadi "stok kritis" saat ini diberi label sesuai maksud kalimat (sekarang, `cek_stok`; kapan/berapa dibeli, `perkiraan_belanja`).
- Kalimat tentang SOP minuman (teh, gula karamel, takaran, Soda Gembira) masuk `sop_panduan`.
- Kalimat adalah tulisan manual; belum ada ucapan asli karyawan. Disarankan ditambah contoh nyata saat demo UMKM (W15) untuk v2.
- Pembagian train/test dan evaluasi ada di `notebooks/intent_baseline.ipynb` (holdout 20% stratified dan CV-5, seed 42).

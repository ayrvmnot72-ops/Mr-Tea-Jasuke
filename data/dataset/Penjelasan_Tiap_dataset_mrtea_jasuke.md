# Kamus Data (Data Dictionary) — Dataset Campuran Asli & Simulasi Mr. Tea & Jasuke

**Tim Capstone:** A26-CS164  
**PIC Data Science:** Ayu Rahma Adibrata (`DS185B6X0301`) & Agnetha Giselle (`DS008B6X0072`)  
**Periode Data:** 1 September – 14 November 2026 (75 Hari)  
**Komposisi Sumber Data:**
- **Data Asli (`Asli`):** 1–14 November 2026 (14 hari), diekstrak langsung dari `Rekap_Penjualan_MrTea_dan_Jasuke_Nov2026.xlsx` (total omzet kotor Rp6.354.008, pengeluaran Rp2.587.000).
- **Data Simulasi (`Simulasi`):** 1 September – 31 Oktober 2026 (61 hari), dibangkitkan menggunakan Python `numpy.random.default_rng(42)` (*fixed seed* = 42) mengikuti distribusi menu, shift, metode bayar, dan pengeluaran dari data asli.

---

## 1. `1_master_menu_takaran.csv` (41 baris)
Digunakan untuk **W2, W3, W9, W11 (persamaan stok), dan W12 (konversi penjualan ke kebutuhan bahan baku)**.

| Kolom | Tipe | Keterangan | Sumber |
| :--- | :--- | :--- | :--- |
| `id_menu` | string | ID unik menu (`MNU-01` s.d. `MNU-41`) | Standarisasi |
| `nama_menu` | string | Nama varian menu sesuai buku kasir | Asli |
| `kategori` | string | Kategori menu (Minuman Reguler/Jumbo/Varian, Jasuke, Snack, Lain-lain) | Asli |
| `harga_satuan_rp` | integer | Harga jual per cup/porsi (Rp) | Asli |
| `daun_teh_gram` s.d. `gas_lpg_gram` | numeric | Takaran pemakaian 15 bahan baku per 1 unit menu terjual | `Asumsi_Resep` |
| `sumber_menu_harga` | string | Penanda sumber daftar menu & harga (`Asli`) | Label Sumber |
| `sumber_takaran` | string | Penanda sumber takaran resep (`Asumsi_Resep`) | Label Sumber |

---

## 2. `2_master_bahan_baku.csv` (15 baris)
Digunakan untuk **W2, W3, W11, W12, dan T13 (batas risiko stok Aman/Waspada/Kritis)**.

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id_bahan` | string | ID unik bahan baku (`BHN-01` s.d. `BHN-15`) |
| `nama_bahan` | string | Nama bahan baku atau kemasan |
| `kategori` | string | Kelompok bahan (Bahan Utama, Kemasan, Bahan Jasuke, Bahan Varian, Bahan Snack, Operasional) |
| `satuan` | string | Satuan ukur (`gram`, `ml`, `pcs`, `porsi`) |
| `stok_awal_default` | numeric | Saldo awal bahan baku pada awal periode |
| `stok_min_waspada` | numeric | Batas stok status **Waspada** |
| `stok_kritis` | numeric | Batas stok status **Kritis** |
| `estimasi_harga_satuan_rp` | float | Estimasi harga beli per satuan ukur (Rp) |
| `sumber_data` | string | Keterangan asal daftar bahan & asumsi batas stok |

---

## 3. `3_transaksi_penjualan_shift.csv` (1.824 baris)
Digunakan untuk **W8, W9 (assessing & cleaning), W10, W12, T6 (Dashboard Streamlit), T7 (time-series split), dan T8 (feature engineering: lag, day-of-week, kanal)**.

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `tanggal` | date (`YYYY-MM-DD`) | Tanggal transaksi (`2026-09-01` s.d. `2026-11-14`) |
| `hari` | string | Nama hari (`Senin` s.d. `Minggu`) |
| `shift` | string | `Shift 1`, `Shift 2`, atau `Shift 3` |
| `pj_shift` | string | Nama karyawan penanggung jawab shift (mempertahankan nilai `[Belum Diisi]` dari buku asli untuk latihan W9) |
| `id_menu`, `nama_menu`, `kategori` | string | Identitas menu yang terjual |
| `kanal` | string | Kanal penjualan (`Toko` atau `Shopee Food`) |
| `metode_bayar` | string | Metode pembayaran (`Cash` atau `QRIS`) |
| `harga_satuan_rp`, `qty`, `total_rp` | integer | Harga satuan, jumlah unit, dan nominal penjualan |
| `sumber_data` | string | `Asli` (1–14 Nov) atau `Simulasi` (1 Sep–31 Okt) |
| `catatan_anomali` | string | Catatan ketidaksesuaian asli di buku kasir (untuk bahan W9) |

---

## 4. `4_rekap_keuangan_harian.csv` (75 baris)
Digunakan untuk **W8, W10, dan T6 (pencocokan angka dashboard dengan rekap harian)**.

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `tanggal`, `hari` | date / string | Tanggal dan hari operasional |
| `pj_shift_1` s.d. `pj_shift_3` | string | Penanggung jawab tiap shift |
| `omset_s1_rp` s.d. `omset_s3_rp` | integer | Omzet kotor per shift (Rp) |
| `total_cash_rp`, `total_qris_rp` | integer | Total penerimaan Cash dan QRIS bersih (Rp) |
| `potongan_pajak_shopee_rp` | integer | Potongan pajak/komisi Shopee Food (Rp) |
| `total_omset_kotor_rp` | integer | Total omzet kotor harian (Rp) |
| `belanja_*_rp`, `biaya_lainnya_rp` | integer | Rincian pengeluaran harian per kategori bahan |
| `total_pengeluaran_rp` | integer | Total pengeluaran operasional harian (Rp) |
| `pendapatan_bersih_rp` | integer | `total_omset_kotor_rp - total_pengeluaran_rp` |
| `sumber_data` | string | `Asli` atau `Simulasi` |

---

## 5. `5_log_stok_harian_bahan.csv` (1.125 baris: 75 hari × 15 bahan)
Digunakan untuk **W4, W11 (verifikasi persamaan stok), W12 (forecasting kebutuhan bahan baku), T6 (selisih stok), dan T13 (klasifikasi risiko out-of-stock)**.

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `tanggal`, `hari` | date / string | Tanggal dan hari pencatatan |
| `id_bahan`, `nama_bahan`, `satuan` | string | Identitas bahan baku |
| `stok_awal` | float | Stok awal hari (`= stok_akhir_fisik` hari sebelumnya) |
| `barang_masuk` | float | Penambahan stok belanja/restock hari berjalan |
| `pemakaian_sistem` | float | Pemakaian terhitung dari `qty terjual × takaran resep` |
| `stok_akhir_sistem` | float | `stok_awal + barang_masuk - pemakaian_sistem` |
| `stok_akhir_fisik` | float | Hasil hitung fisik tutup shift |
| `selisih_stok` | float | `stok_akhir_fisik - stok_akhir_sistem` |
| `kebutuhan_besok_aktual` | float | **Target variabel (y)** untuk model forecasting W12 |
| `status_risiko_stok` | string | **Target variabel (y)** untuk klasifikasi T13 (`Aman`, `Waspada`, `Kritis`) |
| `sumber_data` | string | `Simulasi` atau `Asli_Penjualan + Simulasi_Stok` |

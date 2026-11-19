# Data Assessment

## 1. Overview
- Tujuan Data: Memahami keadaan internal UMKM
- Datasets: 5

## 2. Assessment per Dataset

### 2.1 Master Menu Takaran
- Missing values: 0
- Duplicates: 0
- Inconsistent / invalid values: 0
- Action: N/A

### 2.2 Master Bahan Baku
- Missing values: 0
- Duplicates: 0
- Inconsistent / invalid values: 0
- Action: N/A

### 2.3 Transaksi Penjualan Shift
- Missing values: 1775
- Duplicates: 0
- Inconsistent / invalid values: 0
- Kolom "tanggal" memililiki tipe data string
- Action: Mengisi missing value dengan "Tidak Ada Anomali" dan mengganti tipe data "tanggal" dari string ke datetime

### 2.4 Rekap Keuangan Harian
- Missing values: 0
- Duplicates: 0
- Inconsistent / invalid values: 0
- Kolom "tanggal" memililiki tipe data string
- Action: Mengganti tipe data "tanggal" dari string ke datettime

### 2.5 Log Stok Harian Bahan
- Missing values: 0
- Duplicates: 0
- Inconsistent / invalid values: 0
- Kolom "tanggal" memililiki tipe data string
- Action: Mengganti tipe data "tanggal" dari string ke datettime

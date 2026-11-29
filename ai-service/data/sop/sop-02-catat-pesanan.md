---
id: sop-02-catat-pesanan
judul: SOP Catat Pesanan dan Barang Masuk
status: sesuai-aplikasi
sumber: frontend/src/features/pos/PosPage.tsx, features/stock/StockInPage.tsx, features/orders/OrdersPage.tsx, features/help/HelpPage.tsx (frontend origin/main, 2026-11-29)
---

# SOP Catat Pesanan dan Barang Masuk

## Mencatat pesanan

1. Pilih kanal Toko atau Shopee Food. Harga menyesuaikan kanal; jika harga Shopee Food kosong, dipakai harga toko.
2. Ketuk kartu menu. Setiap ketukan menambah satu porsi.
3. Ubah jumlah di nota bila perlu.
4. Tekan Simpan Pesanan. Stok bahan terpotong otomatis sesuai takaran menu.

Menu tampil redup dengan tulisan "Bahan kurang" jika stok salah satu bahan pada takaran menu tidak cukup untuk satu porsi. Catat barang masuk bila bahan sudah dibeli.

Pesanan yang tersimpan muncul di Riwayat pesanan. Karyawan melihat pesanan shift yang sedang berjalan; pemilik melihat pesanan per tanggal.

## Mencatat barang masuk

1. Buka Stok, lalu Catat barang masuk.
2. Pilih bahan dan isi jumlah yang dibeli.
3. Isi catatan bila perlu (opsional, maksimal 100 karakter).
4. Tambah baris untuk bahan lain bila perlu.
5. Tekan Simpan Barang Masuk. Stok bertambah setelah disimpan.

## Jika salah memasukkan pesanan

Pesanan yang sudah disimpan belum bisa dibatalkan dari aplikasi. Tulis kejadiannya di catatan shift saat tutup shift agar pemilik bisa menyesuaikan.

Pesanan atau barang masuk dengan isian kosong atau jumlah tidak valid tidak bisa disimpan.

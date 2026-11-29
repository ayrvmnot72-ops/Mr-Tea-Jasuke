---
id: sop-05-stok-dan-belanja
judul: SOP Pemantauan Stok dan Perkiraan Belanja
status: sesuai-aplikasi
sumber: frontend/src/features/stock/StockPage.tsx, features/forecast/ForecastPage.tsx, lib/calc.ts, components/shared/badges.tsx (frontend origin/main, 2026-11-29)
---

# SOP Pemantauan Stok dan Perkiraan Belanja

## Stok bahan

Stok berubah otomatis dari pesanan, barang masuk, dan tutup shift. Buka halaman Stok untuk melihat sisa setiap bahan.

Status stok:

- **Aman:** stok di atas stok minimum.
- **Hampir habis:** stok sama dengan atau di bawah stok minimum.
- **Habis:** stok nol atau kurang.

Stok minimum ditetapkan per bahan di data master Bahan baku. Daftar bisa disaring Semua, Menipis, atau Aman, dan bahan bisa dicari berdasarkan nama. Riwayat perubahan stok tujuh hari terakhir menampilkan Barang masuk, Terpakai, dan Penyesuaian tutup shift.

## Risiko habis

Kolom Risiko habis (Aman, Waspada, Kritis) adalah perkiraan model dari pola pemakaian beberapa hari terakhir, bukan stok aktual. Jika perkiraan tidak tersedia, daftar stok tetap akurat.

## Perkiraan belanja

Halaman Perkiraan belanja hanya untuk pemilik. Halaman ini memperkirakan kebutuhan bahan untuk besok dari riwayat penjualan, menampilkan grafik pemakaian 14 hari dan perkiraan besok, serta saran jumlah beli. Saran beli adalah kebutuhan dikurangi stok, dan tidak pernah negatif. Judul halaman menunjukkan jumlah bahan yang perlu dibeli, atau "Stok cukup untuk besok". Perkiraan dari data simulasi diberi tanda simulasi.

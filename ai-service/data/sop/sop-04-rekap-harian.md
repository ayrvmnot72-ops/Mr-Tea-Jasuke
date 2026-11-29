---
id: sop-04-rekap-harian
judul: SOP Rekap Harian
status: sesuai-aplikasi
sumber: frontend/src/features/recap/RecapDetailPage.tsx, RecapListPage.tsx, app/router.tsx (frontend origin/main, 2026-11-29)
---

# SOP Rekap Harian

## Tujuan

Melihat hasil penjualan dan stok per hari tanpa hitung manual.

## Cara membuka

1. Login sebagai pemilik.
2. Buka Rekap harian, lalu pilih tanggal. Tombol hari sebelumnya dan berikutnya tersedia.

## Isi rekap harian

- Omzet, jumlah pesanan, dan omzet per kanal (Toko dan Shopee Food).
- Rekap per shift: nama shift, karyawan yang membuka, dan jam buka.
- Menu terjual.
- Stok harian beserta total selisih; bahan yang melewati toleransi disorot.
- Catatan dari shift, termasuk catatan per bahan.

## Status rekap

Rekap berstatus Sementara selama belum semua shift hari itu ditutup, dan Final setelah semua shift ditutup. Jika tidak ada shift yang dibuka pada tanggal itu, aplikasi menampilkan "Belum ada data untuk tanggal ini".

## Hak akses

Rekap harian hanya dapat diakses pemilik. Karyawan membuka rekap shift setelah menutup shift, dan pemilik dapat membuka rekap harian dari rekap shift.

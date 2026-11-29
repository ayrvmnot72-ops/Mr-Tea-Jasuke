---
id: sop-01-buka-shift
judul: SOP Buka Shift
status: sesuai-aplikasi
sumber: frontend/src/features/shift/ShiftPage.tsx, features/help/HelpPage.tsx (frontend origin/main, 2026-11-29)
---

# SOP Buka Shift

## Tujuan

Memulai shift dengan stok awal yang sama dengan isi rak.

## Langkah

1. Login dengan nama pengguna dan kata sandi.
2. Buka halaman Shift.
3. Pilih nama shift: Pagi, Siang, atau Malam. Aplikasi mengusulkan shift berikutnya sesuai urutan hari ini.
4. Cocokkan stok awal di layar dengan isi rak.
5. Centang konfirmasi, lalu tekan Buka Shift.
6. Setelah shift terbuka, aplikasi membuka halaman PoS dan pesanan sudah bisa dicatat.

## Asal stok awal

Stok awal diambil dari penutupan shift sebelumnya. Layar menampilkan shift, tanggal, dan nama karyawan yang menutupnya, serta tautan ke rekap shift sebelumnya. Jika belum ada shift sebelumnya, stok awal diambil dari data master bahan.

## Shift yang sedang berjalan

- Shift tetap berjalan sampai ditutup lewat halaman Tutup Shift. Keluar dari aplikasi tidak menutup shift.
- Karyawan lain tetap bisa mencatat pesanan dan barang masuk di shift yang dibuka karyawan lain.
- Catat pesanan, catat barang masuk, dan tutup shift hanya bisa dilakukan saat ada shift aktif.
- Halaman Shift menampilkan jumlah pesanan, omzet sementara, dan jumlah catatan barang masuk.

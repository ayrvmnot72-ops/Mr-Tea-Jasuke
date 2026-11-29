---
id: sop-06-akun-dan-penggunaan
judul: SOP Akun dan Penggunaan Aplikasi
status: sesuai-aplikasi
sumber: frontend/src/app/router.tsx, features/auth/LoginPage.tsx, features/help/HelpPage.tsx, features/onboarding/tour.ts (frontend origin/main, 2026-11-29)
---

# SOP Akun dan Penggunaan Aplikasi

## Peran

Ada dua peran: karyawan dan pemilik. Karyawan mencatat pesanan dan stok per shift. Pemilik memantau rekap dan perkiraan belanja.

- Halaman khusus pemilik: Beranda pemilik, Rekap harian, Perkiraan belanja, Dasbor, serta data master Menu dan Bahan baku.
- Karyawan yang membuka halaman pemilik akan melihat halaman akses ditolak.
- Akses tanpa login diarahkan ke halaman login.

## Alur harian singkat

1. Buka shift dan cocokkan stok awal.
2. Catat pesanan dan barang masuk.
3. Tutup shift dengan menghitung stok fisik.
4. Pemilik melihat rekap harian dan perkiraan belanja.

## Bantuan

- Halaman Bantuan memuat panduan buka shift, catat pesanan, catat barang masuk, dan tutup shift, beserta pertanyaan yang sering muncul. Tur singkat tampil saat login pertama dan bisa diulang dari halaman Bantuan.
- Pertanyaan operasional juga bisa diajukan ke Asisten Toko di web.

## Pertanyaan yang sering muncul

- **Kenapa ada tulisan server sedang dinyalakan?** Server gratis tertidur bila lama tidak dipakai. Tunggu hingga satu menit; data tidak hilang.
- **Apakah keluar dari aplikasi menutup shift?** Tidak. Shift tetap berjalan sampai ditutup lewat halaman Tutup Shift.
- **Apa arti label Asumsi pada menu?** Takaran menu tersebut belum dikonfirmasi pemilik dan masih memakai perkiraan tim.

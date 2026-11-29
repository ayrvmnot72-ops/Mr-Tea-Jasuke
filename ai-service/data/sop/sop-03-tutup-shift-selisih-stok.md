---
id: sop-03-tutup-shift-selisih-stok
judul: SOP Tutup Shift dan Selisih Stok
status: sesuai-aplikasi
sumber: frontend/src/features/shift/CloseShiftPage.tsx, features/shift/ShiftRecapPage.tsx, lib/calc.ts, features/help/HelpPage.tsx (frontend origin/main, 2026-11-29)
---

# SOP Tutup Shift dan Selisih Stok

## Tujuan

Mencocokkan stok fisik dengan stok tercatat dan menyimpan rekap shift.

## Langkah tutup shift

1. Pastikan semua pesanan sudah tercatat. Pesanan yang masuk setelah hitungan akan membuat selisih.
2. Buka Shift, lalu Tutup shift. Periksa ringkasan: jumlah pesanan, omzet, omzet Toko dan Shopee Food, serta barang masuk selama shift.
3. Hitung isi rak dan tulis hasilnya untuk setiap bahan. Angka stok sistem disembunyikan agar hitungan tidak terpengaruh.
4. Tinjau selisih setiap bahan. Beri catatan untuk bahan yang selisihnya melewati toleransi.
5. Isi catatan shift bila perlu (opsional).
6. Tekan Tutup Shift dan konfirmasi.

## Selisih dan toleransi

- Selisih adalah hasil hitung fisik dikurangi stok tercatat.
- Toleransi adalah selisih yang masih dianggap wajar untuk bahan itu. Toleransi diatur per bahan di data master Bahan baku.
- Status per bahan: Sesuai (selisih nol), Selisih (masih dalam toleransi), atau Melewati toleransi. Selisih yang sama persis dengan toleransi tidak dianggap melewati.
- Bahan yang melewati toleransi wajib diberi catatan sebelum shift bisa ditutup.
- Penyesuaian tutup shift mencatat stok agar sama dengan hasil hitung fisik.

## Setelah shift ditutup

Aplikasi menampilkan rekap shift: stok awal, masuk, terpakai, tercatat, fisik, dan selisih tiap bahan, beserta catatan shift. Rekap shift bisa dicetak, dan durasi tutup shift dicatat. Rekap harian dibuat otomatis. Hasil penutupan menjadi stok awal shift berikutnya.

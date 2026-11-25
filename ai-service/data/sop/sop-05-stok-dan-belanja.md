---
id: sop-05-stok-dan-belanja
judul: SOP Pemantauan Stok dan Perkiraan Belanja
status: draf
catatan: Draf AE dari alur di project plan. Bagian [PERLU KONFIRMASI PIC] harus divalidasi pemilik/PIC UMKM sebelum dipakai RAG.
---

# SOP Pemantauan Stok dan Perkiraan Belanja

## Status stok

Aplikasi menandai bahan yang hampir habis. Status stok terdiri dari Aman, Waspada, dan Kritis, berdasarkan batas minimum tiap bahan baku pada data master.

## Perkiraan belanja

Setelah rekap harian, aplikasi memperkirakan kebutuhan bahan baku untuk hari berikutnya berdasarkan riwayat penjualan. Hasil perkiraan dipakai sebagai dasar belanja, bukan jaminan angka pasti. Jika dihitung dari data simulasi, perkiraan disertai disclaimer.

## Jika bahan berstatus Waspada atau Kritis

- [PERLU KONFIRMASI PIC] Siapa yang memutuskan belanja dan kapan belanja dilakukan.
- [PERLU KONFIRMASI PIC] Tindakan jika bahan habis di tengah shift.

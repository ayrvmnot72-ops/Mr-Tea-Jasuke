# Mr. Tea & Jasuke API

## Setup lokal

1. Gunakan Node.js 20+ dan PostgreSQL.
2. Salin `.env.example` menjadi `.env`, lalu atur URL database dan `JWT_SECRET`.
3. Jalankan `npm ci`, `npx prisma migrate deploy`, `npx prisma db seed`, lalu `npm run dev`.
4. API berjalan di `http://localhost:3000/api/v1`.

Seed membuat akun demo `owner/owner123` dan `karyawan/karyawan123`. Akun itu hanya untuk development; seed ditolak ketika `NODE_ENV=production`. Buat akun production dengan kredensial unik dan ganti `JWT_SECRET`.

## Test

Test integrasi mengubah data shift dan stok. Jalankan hanya dengan `DATABASE_URL` yang menunjuk database khusus test bernama `*_test`, setelah menjalankan migrasi dan seed di database tersebut. Test menolak database yang tidak berakhiran `_test`.

```powershell
$env:DATABASE_URL='postgresql://postgres:postgres@localhost:5432/mr_tea_jasuke_test?schema=public'
npx prisma migrate deploy
npx prisma db seed
npm test
```

## Konfigurasi AI

Atur `AI_SERVICE_URL` dan, bila diperlukan, `AI_SERVICE_TOKEN` untuk mengaktifkan proxy chat dan forecast. Endpoint AI dibatasi 10 permintaan per menit per alamat IP.

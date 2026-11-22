# Mr-Tea-Jasuke

Capstone Project Asah 2026 — tim A26-CS164. Repo kolaborasi tim (backend, AI/ML, data, dan frontend).

## Bagian Frontend

Kode frontend Mr. Tea & Jasuke berada di folder `frontend/`. Sumber utama perubahan frontend adalah repo mandiri `mrtea-frontend`, lalu disinkronkan ke folder ini.

## Panduan sinkronisasi dua repo

1. Kerja utama dilakukan di repo mandiri `mrtea-frontend`.
2. Saat menyinkronkan ke repo tim (`frontend/`), hanya salin file esensial dan **jangan ikutkan** file/folder non-esensial berikut:
   - `docs/` (termasuk `.md` audit dan `.docx`)
   - `.qa/`, `.claude/`, `.skill/`
   - `tasks/`, `AGENTS.md`
   - `mrtea-tools/` (skrip git pribadi)
   - `dist/` (hasil build)
   - `src/node_modules/` (cache vitest)
   - `scripts/buat-foto-menu.mjs` (kecuali benar-benar dibutuhkan build)
3. File yang dipertahankan: `src/`, `public/`, `index.html`, `package.json`, `package-lock.json`, `vite.config.ts`, `tsconfig*.json`, `.env.example`, `.gitignore`, `.oxlintrc.json`, `.prettierrc`, `vercel.json`, dan `README.md` (ringkas cara menjalankan frontend).
4. `.gitignore` di `frontend/` wajib mengecualikan `node_modules/`, `src/node_modules/`, `dist/`, `.env`, `.env.local`, `.qa/`, `.claude/`, `.skill/`.
5. `gh` CLI tidak tersedia; buat Pull Request manual via GitHub web ke branch `main`.

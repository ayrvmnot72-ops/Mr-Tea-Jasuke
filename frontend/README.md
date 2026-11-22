# Frontend Mr. Tea & Jasuke

Frontend React + TypeScript + Vite untuk aplikasi rekap penjualan dan stok UMKM Mr. Tea & Jasuke (Capstone Asah 2026, tim A26-CS164).

## Cara Menjalankan

```bash
npm install
npm run dev
```

Perintah:
- `npm run typecheck` — type check TypeScript
- `npm run lint` — lint Oxlint
- `npm run test` — test Vitest
- `npm run build` — build produksi
- `npm run foto:menu` — generate foto menu (jika diperlukan)

## Struktur Proyek

```
frontend/
├── public/                # aset statis (favicon, menu/*.webp)
├── src/
│   ├── api/               # service TanStack Query per modul
│   ├── app/               # App.tsx, router.tsx
│   ├── components/
│   │   ├── ui/            # shadcn/ui primitives
│   │   ├── layout/        # AppShell, Sidebar, BottomNav, BrandMark, ShiftChip, StockBell, UserMenu, nav.ts
│   │   ├── shared/        # ResponsiveTable, MenuPhoto, QuantityStepper, SugarControl, KategoriIlustrasi, badges, ConfirmDialog, Field, HelpTooltip, PageHeader, SimulasiBanner
│   │   ├── dev/           # DevTokens (hanya dev)
│   │   ├── feedback/      # ErrorBoundary, NetworkBanners, states
│   │   └── guards/        # auth/role guards
│   ├── features/
│   │   ├── auth/          # LoginPage, session, tujuan
│   │   ├── assistant/     # ChatbotPopup (pop-up melayang), AssistantPage (legacy full page)
│   │   ├── dashboard/     # DashboardPage (gradasi hijau 5 level + filter rentang waktu)
│   │   ├── forecast/      # ForecastPage
│   │   ├── master/        # MenuMasterPage, IngredientMasterPage
│   │   ├── orders/        # OrdersPage
│   │   ├── owner-home/    # OwnerHomePage
│   │   ├── pos/           # PosPage, Nota, KanalToggle
│   │   ├── recap/         # RecapListPage, RecapDetailPage
│   │   ├── shift/         # ShiftPage (shift card berwarna), CloseShiftPage, ShiftRecapPage, StepIndicator
│   │   └── stock/         # StockPage, StockInPage
│   ├── lib/               # axios, tema, flags, calc, format, env, utils, query-client, uuid, foto-menu, menu-photo-upload
│   ├── mocks/             # adapter, handlers, db, chat-brain, logic, scenario (AKAN DIHAPUS setelah backend siap)
│   ├── schemas/           # validasi Zod
│   ├── stores/            # Zustand stores (auth, cart, tema, ui, close-shift)
│   ├── styles/            # globals.css (brand tokens: teh/mint/jagung/amber/tinta/kertas)
│   ├── test/              # Vitest setup
│   ├── types/             # domain.ts
│   └── main.tsx
├── .env.example           # konfigurasi default (VITE_API_BASE_URL=/api/v1)
├── package.json
├── tsconfig*.json
├── vite.config.ts
└── vercel.json
```

## Brand Tokens (globals.css)

| Token | Nilai | Keterangan |
|-------|-------|------------|
| `--teh` | `#56A73E` | Primary Tea Green |
| `--teh-hover` | `#458B31` | Hover primary |
| `--teh-tua` | `#2E6B20` | Active/dark primary |
| `--mint` | `#38D2A3` | Secondary Fresh Mint |
| `--teh-muda` | `#EBFBF5` | Soft surface (bg lembut) |
| `--jagung` | `#F4D026` | Accent 1 Corn Yellow (Jasuke) |
| `--jagung-muda` | `#FFFBEB` | Jagung soft surface |
| `--amber` | `#F39C12` | Accent 2 Warm Amber |
| `--amber-muda` | `#FEF3E2` | Amber soft surface |
| `--kertas` | `#F4FBF8` | Canvas halaman |
| `--kertas-card` | `#FFFFFF` | Kartu/panel |
| `--tinta` | `#111827` | Dark CTA / heading utama |
| `--tinta-muda` | `#1F5654` | Subtext / teks sekunder |

## Status Integrasi Backend

- **Kontrak**: `../backend/docs/openapi.bundled.yaml` (REST, bearer JWT, amplop `{ success, message, data, errors }`)
- **Base URL**: `VITE_API_BASE_URL=/api/v1` (default di `.env.example`)
- **Mock**: `src/mocks/` akan dihapus saat backend nyata tersedia (`VITE_USE_MOCK` dibuang)
- **Endpoint terpetakan**: menu/recipe, bahan/stok, order/pos, shift/rekap, forecast, chatbot (lihat `src/api/*`)

## Catatan bagi Tim

- File non-esensial (`docs/PRD.docx`, `.qa/`, `.claude/`, `.skill/`, `tasks/`, `mrtea-tools/`, `mrtea.zip`, `dist/`, `src/node_modules/`, `scripts/buat-foto-menu.mjs`) **tidak di-commit** ke repo tim. Sudah tercantum di `.gitignore`.
- Dokumentasi acuan utama: `AGENTS.md` dan `docs/README.md` (berkas ini).
- Fitur tunggu keputusan tim: pembatalan pesanan (Q-03), penyimpanan token (Q-10).
- E2E Playwright belum dibuat (PRD 13.3).
- Dataset DS untuk seeding belum dibuat.
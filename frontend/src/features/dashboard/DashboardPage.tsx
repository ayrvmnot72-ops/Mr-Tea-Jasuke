import { useState } from "react"
import { subDays } from "date-fns"
import { CalendarDays, LayoutDashboard } from "lucide-react"
import { useRecaps } from "@/api/insights"
import { EmptyState, ErrorState, ListSkeleton } from "@/components/feedback/states"
import { PageHeader, Panel } from "@/components/shared/PageHeader"
import { Button } from "@/components/ui/button"
import { angka, isoTanggal, rupiah, tanggalRingkas } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { RingkasanRekapHarian } from "@/types/domain"

type Preset = 1 | 7 | 30 | "custom"

function rentangHari(hari: number) {
  const akhir = new Date()
  return { from: isoTanggal(subDays(akhir, hari - 1)), to: isoTanggal(akhir) }
}

function level(nilai: number, max: number) {
  if (nilai <= 0 || max <= 0) return 0
  return Math.min(4, Math.ceil((nilai / max) * 5) - 1)
}

/** Dasbor ringkasan penjualan dari rekap harian, tanpa endpoint dasbor tersendiri. */
export default function DashboardPage() {
  const awal = rentangHari(7)
  const [preset, setPreset] = useState<Preset>(7)
  const [rentang, setRentang] = useState(awal)
  const [draft, setDraft] = useState(awal)
  const valid = draft.from <= draft.to
  const recaps = useRecaps(rentang.from, rentang.to)
  const rows = recaps.data ?? []
  const total = rows.reduce((jumlah, r) => jumlah + r.omzet, 0)
  const pesanan = rows.reduce((jumlah, r) => jumlah + r.jumlahPesanan, 0)
  const max = Math.max(0, ...rows.map((r) => r.omzet))

  const pilihPreset = (hari: 1 | 7 | 30) => {
    const berikutnya = rentangHari(hari)
    setPreset(hari)
    setDraft(berikutnya)
    setRentang(berikutnya)
  }

  return (
    <>
      <PageHeader title="Dasbor" description="Ringkasan omzet dan pesanan berdasarkan rekap harian." />
      <section className="mb-5 rounded-xl border bg-card p-4" aria-labelledby="filter-dasbor">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="filter-dasbor" className="font-semibold">
              Rentang tanggal
            </h2>
            <p className="text-sm text-muted-foreground">Pilih periode untuk memperbarui ringkasan.</p>
          </div>
          <div className="flex flex-wrap gap-2" aria-label="Preset rentang tanggal">
            {([1, 7, 30] as const).map((hari) => (
              <Button
                key={hari}
                type="button"
                size="sm"
                variant={preset === hari ? "default" : "outline"}
                onClick={() => pilihPreset(hari)}
              >
                {hari} Hari
              </Button>
            ))}
            <Button type="button" size="sm" variant={preset === "custom" ? "default" : "outline"} onClick={() => setPreset("custom")}>
              <CalendarDays />
              Custom Range
            </Button>
          </div>
        </div>
        {preset === "custom" && (
          <div className="mt-4 grid gap-3 border-t pt-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
            <label className="grid gap-1.5 text-sm font-medium">
              Tanggal mulai
              <input
                type="date"
                value={draft.from}
                max={draft.to}
                onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))}
                className="h-10 rounded-md border bg-background px-3 text-base"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
              Tanggal akhir
              <input
                type="date"
                value={draft.to}
                min={draft.from}
                onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))}
                className="h-10 rounded-md border bg-background px-3 text-base"
              />
            </label>
            <Button type="button" className="h-10" disabled={!valid} onClick={() => setRentang(draft)}>
              Terapkan
            </Button>
            {!valid && (
              <p className="sm:col-span-3 text-sm text-bahaya" role="alert">
                Tanggal mulai harus sebelum atau sama dengan tanggal akhir.
              </p>
            )}
          </div>
        )}
      </section>

      {recaps.isLoading ? (
        <ListSkeleton rows={6} />
      ) : recaps.isError ? (
        <ErrorState error={recaps.error} onRetry={() => recaps.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState icon={LayoutDashboard} title="Belum ada rekap pada rentang ini">
          Ubah rentang tanggal atau lengkapi penutupan shift agar data muncul.
        </EmptyState>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Ringkasan label="Total omzet" nilai={rupiah(total)} />
            <Ringkasan label="Total pesanan" nilai={angka(pesanan)} />
            <Ringkasan label="Hari terekap" nilai={`${angka(rows.length)} hari`} />
          </div>
          <Panel title="Intensitas omzet harian" className="mt-4">
            <p className="mb-4 text-sm text-muted-foreground">
              Semakin gelap, semakin besar omzet dibandingkan hari lain dalam rentang ini.
            </p>
            <Intensitas rows={rows} max={max} />
            <Legenda max={max} />
          </Panel>
          <Panel title="Rekap per hari" className="mt-4" bodyClassName="p-0">
            <ul className="divide-y">
              {rows.map((r) => (
                <RekapBaris key={r.tanggal} r={r} max={max} />
              ))}
            </ul>
          </Panel>
        </>
      )}
    </>
  )
}

function Ringkasan({ label, nilai }: { label: string; nilai: string }) {
  return (
    <div className="rounded-xl border bg-card px-4 py-3.5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="num mt-1 text-2xl font-bold tracking-tight">{nilai}</p>
    </div>
  )
}

function Intensitas({ rows, max }: { rows: RingkasanRekapHarian[]; max: number }) {
  return (
    <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7" aria-label="Intensitas omzet per hari">
      {rows.map((r) => {
        const tingkat = level(r.omzet, max)
        return (
          <li
            key={r.tanggal}
            title={`${tanggalRingkas(r.tanggal)}: ${rupiah(r.omzet)}, ${angka(r.jumlahPesanan)} pesanan`}
            className={cn(
              "min-w-0 rounded-lg border p-3",
              tingkat === 0
                ? "heat-0 text-tinta"
                : tingkat === 1
                  ? "heat-1 text-tinta"
                  : tingkat === 2
                    ? "heat-2"
                    : tingkat === 3
                      ? "heat-3"
                      : "heat-4",
            )}
          >
            <p className="text-sm font-bold">{tanggalRingkas(r.tanggal)}</p>
            <p className="num mt-4 truncate text-sm font-semibold">{rupiah(r.omzet)}</p>
            <p className="num mt-0.5 text-xs opacity-80">{angka(r.jumlahPesanan)} pesanan</p>
          </li>
        )
      })}
    </ol>
  )
}

function Legenda({ max }: { max: number }) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted-foreground" aria-label="Legenda intensitas omzet">
      <span>Rendah</span>
      <div className="flex" aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className={cn(
              "size-5 border border-background first:rounded-l last:rounded-r",
              i === 0
                ? "heat-swatch-0"
                : i === 1
                  ? "heat-swatch-1"
                  : i === 2
                    ? "heat-swatch-2"
                    : i === 3
                      ? "heat-swatch-3"
                      : "heat-swatch-4",
            )}
          />
        ))}
      </div>
      <span>Tinggi</span>
      <span className="num">Tertinggi {rupiah(max)}</span>
    </div>
  )
}

function RekapBaris({ r, max }: { r: RingkasanRekapHarian; max: number }) {
  const persen = max ? (r.omzet / max) * 100 : 0
  return (
    <li className="px-4 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-semibold">{tanggalRingkas(r.tanggal)}</p>
        <p className="num font-bold">{rupiah(r.omzet)}</p>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
        <div className={cn("h-full", r.status === "lengkap" ? "bg-teh" : "bg-amber")} style={{ width: `${persen}%` }} />
      </div>
      <p className="num mt-1 text-sm text-muted-foreground">
        {angka(r.jumlahPesanan)} pesanan, {r.jumlahBahanBerselisih ? `${angka(r.jumlahBahanBerselisih)} bahan berselisih` : "stok sesuai"}
      </p>
    </li>
  )
}

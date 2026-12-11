import { SKALA_HIJAU_VAR } from "@/lib/green-scale"

/** Legenda mini skala hijau 5 tingkat untuk grafik (DSB-02). */
export function LegendaSkala() {
  return (
    <div className="flex items-center gap-1.5" aria-label="Legenda skala hijau dari rendah ke tinggi">
      <span className="text-xs text-muted-foreground">Rendah</span>
      {SKALA_HIJAU_VAR.map((w) => (
        <span key={w} className="size-3 rounded-sm border border-border" style={{ backgroundColor: w }} aria-hidden />
      ))}
      <span className="text-xs text-muted-foreground">Tinggi</span>
    </div>
  )
}
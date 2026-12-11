import { tingkatWarna } from "@/lib/calc"

/**
 * Skala hijau 5 tingkat terkalibrasi (DSB-02).
 * Nilai hex dipakai untuk dokumentasi dan pengujian; grafik memakai var CSS
 * `--hijau-d1..--hijau-d5` agar otomatis mengikuti tema terang/gelap.
 */
export const SKALA_HIJAU_LIGHT = ["#DDF3E4", "#9EE0B4", "#58C98F", "#4C9A37", "#1F5E2B"] as const
export const SKALA_HIJAU_DARK = ["#21392E", "#2B5742", "#3B8059", "#57A84A", "#7FD16A"] as const

/** Lima warna CSS var skala hijau, rendah ke tinggi. */
export const SKALA_HIJAU_VAR = ["var(--hijau-d1)", "var(--hijau-d2)", "var(--hijau-d3)", "var(--hijau-d4)", "var(--hijau-d5)"] as const

/** Warna batang untuk nilai tertentu; nilai sama/0 → tingkat netral (paling muda). */
export function warnaUntuk(nilai: number, min: number, max: number): string {
  return `var(--hijau-d${tingkatWarna(nilai, min, max) + 1})`
}

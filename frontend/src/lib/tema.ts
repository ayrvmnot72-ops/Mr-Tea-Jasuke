export type PilihanTema = "terang" | "gelap" | "sistem"
export type TemaTerurai = Exclude<PilihanTema, "sistem">

const WARNA_META: Record<TemaTerurai, string> = { terang: "#F5FBF8", gelap: "#0D1512" }
const KUNCI_PERSIST = "mrtea-tema:v2"
const KUNCI_LAMA = "mrtea-tema"
let hentikanListener: (() => void) | undefined

export function resolusiTema(pilihan: PilihanTema, osGelap: boolean): TemaTerurai {
  return pilihan === "sistem" ? (osGelap ? "gelap" : "terang") : pilihan
}

export function terapkanTema(pilihan: PilihanTema): TemaTerurai | undefined {
  if (typeof window === "undefined" || typeof document === "undefined") return undefined
  const osGelap = typeof window.matchMedia === "function" && window.matchMedia("(prefers-color-scheme: dark)").matches
  const tema = resolusiTema(pilihan, osGelap)
  document.documentElement.classList.toggle("dark", tema === "gelap")
  document.documentElement.style.colorScheme = tema
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", WARNA_META[tema])
  return tema
}

export function dengarkanTemaSistem(pilihan: PilihanTema, saatBerubah: () => void = () => terapkanTema(pilihan)) {
  hentikanListener?.()
  hentikanListener = undefined
  if (pilihan !== "sistem" || typeof window === "undefined" || typeof window.matchMedia !== "function") return () => {}
  const media = window.matchMedia("(prefers-color-scheme: dark)")
  const listener = () => saatBerubah()
  media.addEventListener("change", listener)
  hentikanListener = () => {
    media.removeEventListener("change", listener)
    hentikanListener = undefined
  }
  return hentikanListener
}

export function bersihkanPreferensiTema() {
  if (typeof window === "undefined") return
  window.localStorage.removeItem(KUNCI_LAMA)
}

export { KUNCI_PERSIST }

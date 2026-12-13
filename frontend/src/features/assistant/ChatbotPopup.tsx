import { useEffect, useState } from "react"
import { MessageCircle, X } from "lucide-react"
import { Sheet, SheetContent } from "@/components/ui/sheet"
import { flags } from "@/lib/flags"
import { ChatBody } from "./ChatBody"

/**
 * Lacak media query.
 *
 * Kartu desktop dan bottom sheet tidak boleh di-mount bersamaan. Isi `Sheet`
 * dirender lewat portal ke `document.body`, sehingga kelas `lg:hidden` pada
 * pembungkusnya tidak berpengaruh dan sheet tetap tampil penuh di desktop.
 */
function useMediaQuery(kueri: string) {
  const [cocok, setCocok] = useState(() =>
    typeof window === "undefined" ? false : window.matchMedia(kueri).matches,
  )
  useEffect(() => {
    const media = window.matchMedia(kueri)
    const ubah = () => setCocok(media.matches)
    ubah()
    media.addEventListener("change", ubah)
    return () => media.removeEventListener("change", ubah)
  }, [kueri])
  return cocok
}

export function ChatbotPopup() {
  const [terbuka, setTerbuka] = useState(false)
  const [versiSesi, setVersiSesi] = useState(0)
  const desktop = useMediaQuery("(min-width: 1024px)")
  if (!flags.assistant) return null

  const resetPercakapan = () => setVersiSesi((n) => n + 1)

  return (
    <>
      <button
        type="button"
        onClick={() => setTerbuka((o) => !o)}
        title="Asisten Mr. Tea"
        aria-label={terbuka ? "Tutup Chat" : "Asisten Mr. Tea"}
        aria-expanded={terbuka}
        aria-controls="asisten-kartu"
        className="fixed right-5 bottom-[calc(var(--fab-bottom,5.5rem)+env(safe-area-inset-bottom))] z-50 inline-flex h-12 items-center gap-2.5 rounded-full border border-border bg-cta px-4 text-cta-foreground shadow-melayang transition-transform hover:-translate-y-0.5 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none lg:bottom-5 motion-reduce:hover:translate-y-0"
      >
        <span className="relative grid size-6 shrink-0 place-items-center" aria-hidden>
          <MessageCircle
            className={`size-5 transition-all duration-200 ${terbuka ? "scale-75 rotate-90 opacity-0" : "scale-100 rotate-0 opacity-100"}`}
          />
          <X
            className={`absolute size-5 transition-all duration-200 ${terbuka ? "scale-100 rotate-0 opacity-100" : "scale-75 -rotate-90 opacity-0"}`}
          />
        </span>
        <span className="text-sm font-semibold">{terbuka ? "Tutup" : "Asisten"}</span>
      </button>

      {desktop
        ? terbuka && (
            /* Desktop: kartu melayang non-modal tepat di atas FAB, tanpa backdrop. */
            <section
              id="asisten-kartu"
              aria-label="Asisten Mr. Tea & Jasuke"
              className="fixed right-5 bottom-20 z-50 flex h-[min(520px,80vh)] w-[min(380px,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-xl border border-border bg-card shadow-melayang"
            >
              <div className="flex min-h-0 flex-1 p-3">
                <ChatBody key={versiSesi} onReset={resetPercakapan} onClose={() => setTerbuka(false)} />
              </div>
            </section>
          )
        : (
            /* Mobile: bottom sheet modal. */
            <Sheet open={terbuka} onOpenChange={setTerbuka}>
              <SheetContent
                side="bottom"
                showCloseButton={false}
                aria-describedby={undefined}
                className="h-[min(80dvh,540px)] gap-0 rounded-t-2xl p-0 pb-[env(safe-area-inset-bottom)]"
                aria-label="Asisten Mr. Tea & Jasuke"
              >
                <div className="flex min-h-0 flex-1 p-3">
                  <ChatBody key={versiSesi} onReset={resetPercakapan} onClose={() => setTerbuka(false)} />
                </div>
              </SheetContent>
            </Sheet>
          )}
    </>
  )
}

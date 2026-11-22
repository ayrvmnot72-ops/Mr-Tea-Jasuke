import { useState } from "react"
import { Coffee, MessageCircle, X, RotateCcw } from "lucide-react"
import { Sheet, SheetContent } from "@/components/ui/sheet"
import { flags } from "@/lib/flags"
import { ChatBody } from "./ChatBody"
import { cn } from "@/lib/utils"

/** Asisten tersedia dari seluruh halaman tanpa memutus sesi saat navigasi. */
export function ChatbotPopup() {
  const [open, setOpen] = useState(false)
  const [versiSesi, setVersiSesi] = useState(0)
  if (!flags.assistant) return null

  const resetPercakapan = () => setVersiSesi((n) => n + 1)

  // ponytail: kartu desktop non-modal langsung (tanpa Radix) agar bebas backdrop/overlay drawer;
  // upgrade ke Radix Dialog hanya bila perilaku modal memang diminta.
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? "Tutup Chat" : "Buka Asisten Toko"}
        aria-expanded={open}
        aria-controls="asisten-kartu"
        className="no-print fixed right-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-40 inline-flex min-h-11 items-center gap-2 rounded-full border border-primary bg-primary px-3 py-2 text-sm font-bold text-primary-foreground shadow-md shadow-black/15 transition-colors hover:bg-teh-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none lg:right-6 lg:bottom-6 lg:px-4"
      >
        {open ? <X className="size-5" aria-hidden /> : <MessageCircle className="size-5" aria-hidden />}
        <span>{open ? "Tutup Chat" : "Asisten Toko"}</span>
      </button>

      <div id="asisten-kartu" className="no-print hidden lg:block">
        {open && (
          <section
            aria-label="Asisten Toko"
            className="fixed right-6 bottom-24 z-50 flex h-[min(620px,calc(100dvh-7.5rem))] w-[min(400px,calc(100vw-3rem))] flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-lg shadow-black/10"
          >
            <ChatHeader onReset={resetPercakapan} onClose={() => setOpen(false)} />
            <div className="flex min-h-0 flex-1 p-4">
              <ChatBody key={versiSesi} compact />
            </div>
          </section>
        )}
      </div>

      <div className="no-print lg:hidden">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent
            side="bottom"
            showCloseButton={false}
            className="h-[min(44rem,calc(100dvh-0.75rem))] gap-0 rounded-t-3xl p-0 pb-[env(safe-area-inset-bottom)]"
            aria-label="Asisten Toko"
          >
            <ChatHeader mobile onReset={resetPercakapan} onClose={() => setOpen(false)} />
            <div className="flex min-h-0 flex-1 p-4">
              <ChatBody key={versiSesi} compact />
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </>
  )
}

function ChatHeader({ mobile = false, onReset, onClose }: { mobile?: boolean; onReset: () => void; onClose: () => void }) {
  return (
    <div className="relative flex items-center gap-2 border-b border-border bg-card px-3 py-2.5">
      {mobile && <div className="absolute top-2 left-1/2 h-1 w-10 -translate-x-1/2 rounded-full bg-border" aria-hidden />}
      <span
        className={cn("grid size-9 shrink-0 place-items-center rounded-full bg-teh", mobile && "size-10")}
        aria-hidden
      >
        <Coffee className="size-5 text-primary-foreground" />
      </span>
      <div className="min-w-0 flex-1 pr-2">
        <h2 className="text-sm leading-tight font-bold text-foreground">Asisten Toko</h2>
        <p className="flex items-center gap-1.5 text-xs leading-tight text-muted-foreground">
          <span className="size-2 shrink-0 rounded-full bg-ok" aria-hidden />
          Online
        </p>
      </div>
      <button
        type="button"
        onClick={onReset}
        aria-label="Percakapan baru"
        className="grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
      >
        <RotateCcw className="size-5" aria-hidden />
      </button>
      <button
        type="button"
        onClick={onClose}
        aria-label="Tutup Asisten Toko"
        className="grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
      >
        <X className="size-5" aria-hidden />
      </button>
    </div>
  )
}

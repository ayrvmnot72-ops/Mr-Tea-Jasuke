import { useState } from "react"
import { MessageCircle } from "lucide-react"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { flags } from "@/lib/flags"
import { ChatBody } from "./ChatBody"

/** Asisten tersedia dari seluruh halaman tanpa memutus sesi saat navigasi. */
export function ChatbotPopup() {
  const [open, setOpen] = useState(false)
  if (!flags.assistant) return null

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Buka Asisten Toko"
        aria-expanded={open}
        aria-haspopup="dialog"
        className="no-print fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-40 grid size-11 place-items-center rounded-full border border-teh bg-teh text-primary-foreground hover:bg-teh-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none lg:right-6 lg:bottom-6"
      >
        <MessageCircle className="size-5" aria-hidden />
      </button>

      <div className="no-print hidden lg:block">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent side="right" className="w-[420px] max-w-[calc(100vw-2rem)] gap-0 p-0 sm:max-w-[420px]" aria-describedby="asisten-popup-keterangan">
            <SheetHeader className="border-b pr-12">
              <SheetTitle>Asisten Toko</SheetTitle>
              <SheetDescription id="asisten-popup-keterangan">Tanya SOP, sisa stok, atau penjualan hari ini.</SheetDescription>
            </SheetHeader>
            <div className="flex min-h-0 flex-1 p-4"><ChatBody compact /></div>
          </SheetContent>
        </Sheet>
      </div>

      <div className="no-print lg:hidden">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent side="bottom" className="h-[min(44rem,calc(100dvh-1rem))] gap-0 rounded-t-2xl p-0 pb-[env(safe-area-inset-bottom)]" aria-describedby="asisten-sheet-keterangan">
            <SheetHeader className="border-b pr-12">
              <SheetTitle>Asisten Toko</SheetTitle>
              <SheetDescription id="asisten-sheet-keterangan">Tanya SOP, sisa stok, atau penjualan hari ini.</SheetDescription>
            </SheetHeader>
            <div className="flex min-h-0 flex-1 p-4"><ChatBody compact /></div>
          </SheetContent>
        </Sheet>
      </div>
    </>
  )
}

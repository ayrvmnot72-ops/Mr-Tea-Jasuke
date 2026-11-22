import { useState } from "react"
import { MessageCircle, X } from "lucide-react"
import { BrandMark } from "@/components/layout/BrandMark"
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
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
        className="no-print fixed right-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-40 inline-flex min-h-11 items-center gap-2 rounded-full border border-primary bg-primary py-2 pr-4 pl-3 text-sm font-bold text-primary-foreground shadow-md shadow-black/15 transition-colors hover:bg-teh-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none lg:right-6 lg:bottom-6"
      >
        <MessageCircle className="size-5" aria-hidden />
        <span>Asisten Toko</span>
      </button>

      <div className="no-print hidden lg:block">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent
            side="right"
            showCloseButton={false}
            className="inset-y-0 right-0 h-full w-[27rem] max-w-[calc(100vw-2rem)] gap-0 p-0 sm:max-w-[27rem]"
            aria-describedby="asisten-popup-keterangan"
          >
            <ChatHeader descriptionId="asisten-popup-keterangan" />
            <div className="flex min-h-0 flex-1 p-4">
              <ChatBody compact />
            </div>
          </SheetContent>
        </Sheet>
      </div>

      <div className="no-print lg:hidden">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent
            side="bottom"
            showCloseButton={false}
            className="h-[min(44rem,calc(100dvh-0.75rem))] gap-0 rounded-t-2xl p-0 pb-[env(safe-area-inset-bottom)]"
            aria-describedby="asisten-sheet-keterangan"
          >
            <ChatHeader descriptionId="asisten-sheet-keterangan" mobile />
            <div className="flex min-h-0 flex-1 p-4">
              <ChatBody compact />
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </>
  )
}

function ChatHeader({ descriptionId, mobile = false }: { descriptionId: string; mobile?: boolean }) {
  return (
    <SheetHeader className="relative gap-2 border-b px-4 py-3 pr-14">
      {mobile && <div className="absolute top-2 left-1/2 h-1 w-10 -translate-x-1/2 rounded-full bg-border" aria-hidden />}
      <div className={mobile ? "flex flex-col gap-1.5 pt-3" : "flex flex-col gap-1.5"}>
        <BrandMark />
        <SheetTitle className="text-sm leading-none font-semibold">Asisten Toko</SheetTitle>
        <SheetDescription id={descriptionId} className="flex items-center gap-2 text-xs leading-none">
          <span className="size-2 rounded-full bg-ok" aria-hidden />
          Tersedia untuk membantu operasional toko
        </SheetDescription>
      </div>
      <SheetClose
        className="absolute top-3 right-3 grid size-11 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
        aria-label="Tutup Asisten Toko"
      >
        <X className="size-5" aria-hidden />
      </SheetClose>
    </SheetHeader>
  )
}

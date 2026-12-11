import { QrCode, Wallet } from "lucide-react"
import { cn } from "@/lib/utils"
import type { MetodePembayaran } from "@/types/domain"

const OPSI: { v: MetodePembayaran; label: string; icon: React.ElementType }[] = [
  { v: "tunai", label: "Tunai", icon: Wallet },
  { v: "qris", label: "QRIS", icon: QrCode },
]

/** Pemilih metode pembayaran (Tunai/QRIS) untuk POST /orders OpenAPI. */
export function MetodeToggle({ metode, setMetode, className }: { metode: MetodePembayaran; setMetode: (m: MetodePembayaran) => void; className?: string }) {
  return (
    <div role="radiogroup" aria-label="Metode pembayaran" className={cn("grid grid-cols-2 gap-1 rounded-xl border bg-muted p-1", className)}>
      {OPSI.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={metode === o.v}
          onClick={() => setMetode(o.v)}
          className={cn(
            "flex h-10 items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
            metode === o.v ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          <o.icon className="size-4" aria-hidden />
          {o.label}
        </button>
      ))}
    </div>
  )
}

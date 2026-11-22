import { Moon, Sun, Sunrise } from "lucide-react"
import { Link } from "react-router"
import { useActiveShift } from "@/api/operations"
import { jam, namaShiftLabel } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { NamaShift } from "@/types/domain"

/** Warna lembut per shift. Status selalu teks + ikon, bukan warna saja. */
export function shiftTone(nama: NamaShift | undefined) {
  if (nama === "pagi") return { chip: "border-amber/50 bg-amber-muda text-amber-tua hover:bg-amber-muda/80", icon: Sun, dot: "bg-amber" }
  if (nama === "siang") return { chip: "border-mint/50 bg-mint-muda text-mint-tua hover:bg-mint-muda/80", icon: Sunrise, dot: "bg-mint" }
  if (nama === "malam") return { chip: "border-teh/50 bg-teh-muda text-teh-tua hover:bg-teh-muda/80", icon: Moon, dot: "bg-teh" }
  return { chip: "border-border bg-card text-muted-foreground hover:text-foreground", icon: Moon, dot: "bg-muted-foreground/40" }
}

/** Status shift selalu terlihat di topbar (NAV-03) */
export function ShiftChip({ className }: { className?: string }) {
  const { data: shift, isLoading } = useActiveShift()
  if (isLoading) return <span className={cn("h-8 w-36 animate-pulse rounded-full bg-muted", className)} />
  const tone = shiftTone(shift?.nama)
  const Icon = shift ? tone.icon : Moon
  return (
    <Link
      to="/shift"
      data-tour="shift-chip"
      className={cn(
        "inline-flex min-h-11 items-center gap-2 rounded-full border px-3 text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        tone.chip,
        className,
      )}
    >
      {shift ? (
        <Icon className="size-4 shrink-0" aria-hidden />
      ) : (
        <span className="size-2 rounded-full bg-muted-foreground/40" aria-hidden />
      )}
      {shift ? (
        <span>
          Shift {namaShiftLabel[shift.nama]} <span className="hidden font-normal opacity-70 sm:inline">sejak {jam(shift.dibukaPada)}</span>
        </span>
      ) : (
        "Belum ada shift"
      )}
    </Link>
  )
}

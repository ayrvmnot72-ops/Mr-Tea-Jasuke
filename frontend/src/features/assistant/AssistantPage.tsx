import { ChatBody } from "./ChatBody"

/**
 * Halaman Asisten Toko penuh (legacy/kompatibilitas rute).
 * Menggunakan ChatBody yang sama dengan ChatbotPopup agar sesi tetap sinkron.
 */
export default function AssistantPage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col lg:min-h-[calc(100dvh-8.5rem)]">
      <div className="mb-4">
        <h1 className="text-2xl font-bold tracking-tight">Asisten Toko</h1>
        <p className="text-sm text-muted-foreground">Tanya SOP, sisa stok, atau penjualan hari ini.</p>
      </div>
      <ChatBody />
    </div>
  )
}

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { http } from "@/lib/axios"
import type { DampakFitur, MetrikModel, RingkasanRekapHarian, RiwayatPemakaian } from "@/types/domain"
import { mapChat, mapChatHistory, mapPerkiraan, mapRekapHarian } from "./mappers"
import { qk } from "./query-keys"

export function useRecaps(from: string, to: string) {
  return useQuery({
    queryKey: qk.recaps(from, to),
    queryFn: () =>
      http.get<unknown[]>("/recaps", { params: { startDate: from, endDate: to } }).then((r) =>
        r.data.map((x): RingkasanRekapHarian => {
          const d = mapRekapHarian(x)
          return { tanggal: d.tanggal, status: "lengkap", omzet: d.omzet, jumlahPesanan: d.jumlahPesanan, jumlahBahanBerselisih: 0 }
        }),
      ),
  })
}

export function useRecap(tanggal: string | undefined) {
  return useQuery({
    queryKey: qk.recap(tanggal ?? ""),
    // TODO(BACKEND-SYNC): DailyRecap tidak punya perShift/stokHarian; stokHarian kosong sampai endpoint tersedia.
    queryFn: () => http.get<unknown>(`/recaps/${tanggal}`).then((r) => mapRekapHarian(r.data)),
    enabled: !!tanggal,
  })
}

/** Endpoint AI tidak di-retry berulang agar kartu galat cepat tampil (T4) */
export function useForecast() {
  return useQuery({
    queryKey: qk.forecast(),
    queryFn: () => http.post<unknown>("/forecast", {}).then((r) => mapPerkiraan(r.data)),
    retry: 1,
    staleTime: 5 * 60_000,
  })
}

/** TODO(BACKEND-SYNC): /forecast/history mengembalikan riwayat ForecastResult, bukan pemakaian harian per bahan. */
export function useForecastHistory(bahanId: string | null) {
  return useQuery({
    queryKey: qk.forecastHistory(bahanId ?? ""),
    queryFn: () => http.get<RiwayatPemakaian[]>("/forecast/history", { params: { limit: 10 } }).then((r) => r.data as unknown as RiwayatPemakaian[]),
    enabled: !!bahanId,
    retry: 1,
  })
}

/** TODO(BACKEND-SYNC): metrik evaluasi model tidak ada di OpenAPI; jangan panggil server. */
export function useForecastMetrics() {
  return useQuery({
    queryKey: qk.forecastMetrics,
    queryFn: async () => ({ model: [] as MetrikModel[], dampakFitur: [] as DampakFitur[] }),
    enabled: false,
  })
}

// TODO(BACKEND-SYNC): enforce chat session ownership server-side.
export function useChatHistory(sesiId?: string) {
  return useQuery({
    queryKey: qk.chat(sesiId),
    queryFn: () => http.get<unknown[]>("/chat/history", { params: { sessionId: sesiId } }).then((r) => r.data.flatMap(mapChatHistory)),
    enabled: !!sesiId,
    retry: 1,
  })
}

export function useSendChat() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (b: { pesan: string; sesiId?: string }) =>
      http.post<unknown>("/chat", { message: b.pesan, sessionId: b.sesiId }, { timeout: 30_000 }).then((r) => mapChat(r.data)),
    onSuccess: (msg) => qc.invalidateQueries({ queryKey: qk.chat(msg.sesiId) }),
  })
}

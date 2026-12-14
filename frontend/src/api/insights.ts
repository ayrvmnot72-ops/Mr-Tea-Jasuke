import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { http } from "@/lib/axios"
import {
  idBahan,
  mapPesanChat,
  mapPerkiraan,
  parseNumericId,
  type ChatResponseDto,
  type ForecastResultDto,
  type InferenceLogDto,
  type StockMovementDto,
} from "@/api/mappers"
import type { Bahan, Perkiraan, RiwayatPemakaian } from "@/types/domain"
import { qk } from "./query-keys"

/** Rekap harian didefinisikan di operations.ts (butuh gabungan /recaps + /shifts + /ingredients). */
export { useRecaps, useRecap } from "./operations"

/**
 * Perkiraan belanja: POST /forecast. Backend memakai target H+1 dan 14 hari riwayat,
 * jadi FE tidak mengirim parameter apa pun (backend menolak `historyDays`).
 */
export function useForecast() {
  return useQuery({
    queryKey: qk.forecast(),
    queryFn: async (): Promise<Perkiraan> => {
      const res = await http.post<ForecastResultDto>("/forecast", {})
      const bahan = await http.get<{ id: number; unit: string }[]>("/ingredients").then((r) => r.data)
      const byId = new Map(bahan.map((b) => [idBahan(b.id), { satuan: b.unit as Bahan["satuan"], presisi: 0 as const }]))
      return mapPerkiraan(res.data, byId as never)
    },
    retry: 1,
    staleTime: 5 * 60_000,
  })
}

/**
 * Riwayat pemakaian harian untuk grafik: OpenAPI /forecast/history berisi log inferensi,
 * bukan deret pakai harian, jadi deret 14 hari diturunkan dari /stock/movements?type=SALE.
 */
export function useForecastHistory(bahanId: string | null) {
  return useQuery({
    queryKey: [...qk.forecastHistory(14), bahanId ?? ""] as const,
    queryFn: async (): Promise<RiwayatPemakaian[]> => {
      const res = await http.get<{ items: StockMovementDto[] }>("/stock/movements", {
        params: { ingredientId: parseNumericId(bahanId ?? "0"), type: "SALE" },
      })
      const perHari = new Map<string, number>()
      for (const m of res.data.items) {
        const hari = m.createdAt.slice(0, 10)
        perHari.set(hari, (perHari.get(hari) ?? 0) + Math.abs(m.quantity))
      }
      return [...perHari.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([tanggal, aktual]) => ({ tanggal, aktual }))
    },
    enabled: !!bahanId,
    retry: 1,
  })
}

/** Log inferensi forecast terakhir. */
export function useForecastLog(limit = 10) {
  return useQuery({
    queryKey: qk.forecastHistory(limit),
    queryFn: () =>
      http
        .get<InferenceLogDto[] | { items: InferenceLogDto[] }>("/forecast/history", { params: { limit } })
        .then((r) => (Array.isArray(r.data) ? r.data : (r.data?.items ?? []))),
    retry: 1,
  })
}

export function useChatHistory(sesiId?: string) {
  return useQuery({
    queryKey: qk.chat(sesiId),
    queryFn: () =>
      http
        .get<InferenceLogDto[] | { items: InferenceLogDto[] }>("/chat/history", { params: { sessionId: sesiId } })
        .then((r) => {
          const items = Array.isArray(r.data) ? r.data : (r.data?.items ?? [])
          return [...items]
            .sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : a.id - b.id))
            .flatMap(mapPesanChat)
        }),
    /** Backend mewajibkan sessionId; jangan memanggil tanpa sesi agar tidak muncul galat 400 di konsol. */
    enabled: !!sesiId,
    retry: 1,
  })
}

export function useSendChat() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (b: { message: string; sessionId?: string }) =>
      http.post<ChatResponseDto>("/chat", b, { timeout: 30_000 }).then((r) => r.data),
    onSuccess: (msg) => qc.invalidateQueries({ queryKey: qk.chat(msg.sessionId) }),
  })
}

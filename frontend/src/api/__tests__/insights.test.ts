import { createElement, type ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderHook, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { http } from "@/lib/axios"
import { useChatHistory, useForecast, useForecastLog } from "@/api/insights"

const wrapper = ({ children }: { children: ReactNode }) =>
  createElement(QueryClientProvider, { client: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }, children)

const forecastBody = {
  targetDate: "2026-12-11",
  modelVersion: "v1",
  selectedModel: "Regresi Ridge",
  metrics: { name: "Regresi Ridge", mae: 29.4, rmse: 38.9 },
  modelComparison: [
    { name: "Moving average 7 hari", mae: 41.8, rmse: 55.2, features: ["lag"], type: "BASELINE" as const },
    { name: "Regresi Ridge", mae: 29.4, rmse: 38.9, features: ["lag", "day_of_week"], type: "MODEL" as const },
  ],
  predictions: [
    { ingredientId: 1, ingredientName: "Teh", unit: "gram", predictedQty: 250, currentStock: 100, minStock: 50, recommendedRestock: 150 },
  ],
}

describe("insights hooks menyesuaikan kontrak backend", () => {
  afterEach(() => vi.restoreAllMocks())

  it("useForecast mengirim POST /forecast tanpa targetDate dan menurunkan evaluasi", async () => {
    const post = vi.spyOn(http, "post").mockResolvedValue({ data: forecastBody } as never)
    vi.spyOn(http, "get").mockResolvedValue({ data: [] } as never)
    const { result } = renderHook(() => useForecast(), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(post).toHaveBeenCalledWith("/forecast", {})
    expect(post.mock.calls[0][1]).not.toHaveProperty("targetDate")
    expect(result.current.data?.evaluasi?.model).toHaveLength(2)
  })

  it("useForecast tidak mengirim parameter apa pun (backend menolak historyDays)", async () => {
    const post = vi.spyOn(http, "post").mockResolvedValue({ data: forecastBody } as never)
    vi.spyOn(http, "get").mockResolvedValue({ data: [] } as never)
    const { result } = renderHook(() => useForecast(), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(post).toHaveBeenCalledWith("/forecast", {})
    expect(post.mock.calls[0][1]).not.toHaveProperty("historyDays")
  })

  it("useChatHistory membaca {items} dan menampilkan pertanyaan + jawaban berurutan kronologis", async () => {
    vi.spyOn(http, "get").mockResolvedValue({
      data: {
        items: [
          {
            id: 2, type: "CHAT", sessionId: "s", userId: 1,
            question: "Omzet hari ini?", answer: "Omzet 100 ribu.", intent: "REKAP", refused: false,
            provider: "GEMINI", latencyMs: 800, createdAt: "2026-12-10T09:00:00.000Z",
          },
          {
            id: 1, type: "CHAT", sessionId: "s", userId: 1,
            question: "Stok teh berapa?", answer: "Sisa 2 kg.", intent: "CEK_STOK", refused: false,
            provider: "GEMINI", latencyMs: 900, createdAt: "2026-12-10T08:00:00.000Z",
          },
        ],
        pagination: { page: 1, limit: 50, total: 2 },
      },
    } as never)
    const { result } = renderHook(() => useChatHistory("s"), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.map((p) => `${p.peran}:${p.isi}`)).toEqual([
      "pengguna:Stok teh berapa?",
      "asisten:Sisa 2 kg.",
      "pengguna:Omzet hari ini?",
      "asisten:Omzet 100 ribu.",
    ])
  })

  it("useChatHistory juga menerima bentuk array dari mock", async () => {
    vi.spyOn(http, "get").mockResolvedValue({
      data: [
        { id: 1, type: "CHAT", sessionId: "s", userId: 1, question: "Halo", answer: null, createdAt: "2026-12-10T08:00:00.000Z" },
        { id: 2, type: "CHAT", sessionId: "s", userId: 1, question: null, answer: "Hai juga", createdAt: "2026-12-10T08:00:01.000Z" },
      ],
    } as never)
    const { result } = renderHook(() => useChatHistory("s"), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.map((p) => `${p.peran}:${p.isi}`)).toEqual(["pengguna:Halo", "asisten:Hai juga"])
  })

  it("useForecastLog tidak memanggil /forecast/metrics", async () => {
    const get = vi.spyOn(http, "get").mockResolvedValue({ data: { items: [], pagination: { page: 1, limit: 10, total: 0 } } } as never)
    const { result } = renderHook(() => useForecastLog(10), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(get).toHaveBeenCalledWith("/forecast/history", { params: { limit: 10 } })
    expect(get.mock.calls.some(([url]) => String(url).includes("/forecast/metrics"))).toBe(false)
  })
})

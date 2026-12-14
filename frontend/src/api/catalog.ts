import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { http } from "@/lib/axios"
import { flags } from "@/lib/flags"
import {
  kategoriApi,
  kategoriUi,
  mapBahan,
  mapMenu,
  mapMutasi,
  mapRisiko,
  menuIdFromCode,
  parseNumericId,
  type IngredientDto,
  type MenuItemDto,
  type RecipeItemDto,
  type StockMovementDto,
} from "@/api/mappers"
import type { Bahan, Menu, Satuan } from "@/types/domain"
import { qk } from "./query-keys"

export interface MenuInput {
  nama: string
  kategori: Menu["kategori"]
  harga: { toko: number; shopee_food: number | null }
  aktif: boolean
  sumberTakaran: Menu["sumberTakaran"]
  bisaAturGula?: boolean
  fotoUrl?: string
  takaran: { bahanId: string; jumlahPerPorsi: number }[]
}
export interface BahanInput {
  nama: string
  satuan: Satuan
  presisi: 0 | 1 | 2
  stokMinimum: number
  toleransiSelisih: number
  stokAwal?: number
}

interface MenuItemWithRecipeDto extends MenuItemDto {
  recipe?: RecipeItemDto[]
  hargaShopee?: number | null
  bisaAturGula?: boolean
  fotoUrl?: string
}

const ambilBahan = () => http.get<IngredientDto[]>("/ingredients").then((r) => r.data.map(mapBahan))

export function useMenus(opts: { aktif?: boolean } = {}) {
  return useQuery({
    queryKey: qk.menus(opts.aktif),
    queryFn: async (): Promise<{ menus: Menu[]; menuIdMap: Record<string, number> }> => {
      const [menus, bahan] = await Promise.all([
        http
          .get<MenuItemWithRecipeDto[]>("/menu-items", {
            params: { includeInactive: opts.aktif === false ? true : undefined },
          })
          .then((r) => r.data),
        ambilBahan(),
      ])
      const byId = new Map(bahan.map((b) => [b.id, b]))
      const menuIdMap: Record<string, number> = {}
      const result: Menu[] = []
      for (const m of menus) {
        if (opts.aktif && !m.isActive) continue
        const domain = mapMenu({ ...m, takaranApi: m.recipe }, byId)
        menuIdMap[domain.id] = m.id
        result.push(domain)
      }
      return { menus: result, menuIdMap }
    },
  })
}

export function useIngredients() {
  return useQuery({
    queryKey: qk.ingredients,
    queryFn: () => http.get<IngredientDto[]>("/ingredients").then((r) => r.data.map(mapBahan)),
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  })
}

export function useLowStock() {
  return useQuery({
    queryKey: [...qk.ingredients, "low"] as const,
    queryFn: () => http.get<IngredientDto[]>("/stock/low").then((r) => r.data.map(mapBahan)),
  })
}

export function useMovements(f: { bahanId?: string | null; tanggal?: string; jenis?: "SALE" | "INCOMING" | "ADJUSTMENT" } = {}, enabledOverride = true) {
  return useQuery({
    queryKey: qk.movements({ ...f, bahanId: f.bahanId ?? undefined }),
    queryFn: () =>
      http
        .get<{ items: StockMovementDto[] }>("/stock/movements", {
          params: { ingredientId: f.bahanId ? parseNumericId(f.bahanId) : undefined, date: f.tanggal, type: f.jenis },
        })
        .then((r) => r.data.items.map((m) => mapMutasi(m))),
    enabled: (f.bahanId === undefined ? true : !!f.bahanId) && enabledOverride,
  })
}

export interface StockDailyItem {
  ingredientId: number
  code: string
  name: string
  unit: string
  openingStock: number
  incomingStock: number
  usedStock: number
  expectedStock: number
  physicalStock: number | null
  difference: number | null
}

export interface StockDaily {
  date: string
  shiftsCount: number
  items: StockDailyItem[]
}

interface DailyStockLogDto {
  date: string
  ingredientId: number
  ingredientCode: string
  ingredientName: string
  unit: string
  openingStock: number
  incomingStock: number
  usedStock: number
  closingStockSystem: number
  closingStockPhysical: number | null
  difference: number | null
}

/**
 * Backend mengembalikan array DailyStockLog (bukan { date, shiftsCount, items } di OpenAPI).
 * Bentuk objek tetap diterima supaya FE tidak pecah bila kontrak diselaraskan nanti.
 */
function mapStockDaily(data: DailyStockLogDto[] | StockDaily, tanggal: string): StockDaily {
  if (Array.isArray(data)) {
    return {
      date: data[0]?.date ?? tanggal,
      shiftsCount: 0,
      items: data.map((d) => ({
        ingredientId: d.ingredientId,
        code: d.ingredientCode,
        name: d.ingredientName,
        unit: d.unit,
        openingStock: d.openingStock,
        incomingStock: d.incomingStock,
        usedStock: d.usedStock,
        expectedStock: d.closingStockSystem,
        physicalStock: d.closingStockPhysical,
        difference: d.difference,
      })),
    }
  }
  return data
}

export function useStockDaily(tanggal: string | undefined) {
  return useQuery({
    queryKey: qk.stockDaily(tanggal ?? ""),
    queryFn: () =>
      http.get<DailyStockLogDto[] | StockDaily>("/stock/daily", { params: { date: tanggal } }).then((r) => mapStockDaily(r.data, tanggal!)),
    enabled: !!tanggal,
  })
}

export function useRisk() {
  return useQuery({
    queryKey: qk.risk,
    queryFn: () =>
      http
        .get<{ ingredientId: number; riskLevel: string; probability?: number }[]>("/stock/risk")
        .then((r) => r.data.map(mapRisiko)),
    enabled: flags.riskModel,
    retry: false,
  })
}

export function useRecipe(menuId: string | undefined) {
  return useQuery({
    queryKey: qk.menuRecipe(menuId ?? ""),
    queryFn: () =>
      http.get<RecipeItemDto[]>(`/menu-items/${parseNumericId(menuId!)}/recipe`).then((r) => r.data),
    enabled: !!menuId,
  })
}

export function useSaveMenu() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, data }: { id?: string; data: MenuInput }): Promise<Menu> => {
      const body = {
        name: data.nama,
        category: kategoriApi(data.kategori),
        price: data.harga.toko,
        isActive: data.aktif,
        priceSource: "ASUMSI",
        recipeSource: data.sumberTakaran === "pic" ? "KONFIRMASI_PIC" : "ASUMSI_RESEP",
      }
      const res = id
        ? await http.put<MenuItemDto>(`/menu-items/${parseNumericId(id)}`, body)
        : await http.post<MenuItemDto>("/menu-items", body)
      const bahan = qc.getQueryData<Bahan[]>(qk.ingredients) ?? []
      const menu = mapMenu({ ...res.data, takaranApi: data.takaran.map((t) => ({ ingredientId: parseNumericId(t.bahanId), quantity: t.jumlahPerPorsi })) }, new Map(bahan.map((b) => [b.id, b])))
      // Resep disimpan terpisah setelah menu punya ID.
      const targetId = parseNumericId(menu.id)
      if (targetId) {
        await http.put(`/menu-items/${targetId}/recipe`, {
          recipes: data.takaran.map((t) => ({ ingredientId: parseNumericId(t.bahanId), quantity: t.jumlahPerPorsi })),
        })
      }
      return menu
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.menusAll }),
  })
}

export function useMenuStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, aktif }: { id: string; aktif: boolean }) =>
      http.put<MenuItemDto>(`/menu-items/${parseNumericId(id)}`, { isActive: aktif }).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.menusAll }),
  })
}

export function useSaveBahan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, data }: { id?: string; data: BahanInput }): Promise<Bahan> => {
      const body = {
        name: data.nama,
        unit: data.satuan,
        currentStock: data.stokAwal ?? 0,
        minStock: data.stokMinimum,
        criticalStock: Math.max(0, data.stokMinimum - data.toleransiSelisih),
      }
      const res = id
        ? await http.put<IngredientDto>(`/ingredients/${parseNumericId(id)}`, body)
        : await http.post<IngredientDto>("/ingredients", body)
      return mapBahan(res.data)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.ingredients })
      qc.invalidateQueries({ queryKey: qk.menusAll })
    },
  })
}

export function useBahanStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, aktif }: { id: string; aktif: boolean }) =>
      http.delete(`/ingredients/${parseNumericId(id)}`).then(() => ({ id, aktif } as { id: string; aktif: boolean })),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.ingredients })
      qc.invalidateQueries({ queryKey: qk.menusAll })
    },
  })
}

export { kategoriUi, menuIdFromCode }

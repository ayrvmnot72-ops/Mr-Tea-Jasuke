import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { http } from "@/lib/axios"
import type { Menu, RisikoStok, Satuan } from "@/types/domain"
import { mapBahan, mapMenu, mapMutasi } from "./mappers"
import { qk } from "./query-keys"

export interface MenuInput {
  nama: string
  kategori: Menu["kategori"]
  harga: { toko: number; shopee_food: number | null }
  aktif: boolean
  sumberTakaran: Menu["sumberTakaran"]
  takaran: { bahanId: string; jumlahPerPorsi: number }[]
  /** TODO(BACKEND-SYNC): foto menu belum tersedia di OpenAPI v1. */
  fotoUrl?: string
}

export interface BahanInput {
  nama: string
  satuan: Satuan
  presisi: 0 | 1 | 2
  stokMinimum: number
  toleransiSelisih: number
  stokAwal?: number
}

const bodyMenu = (d: MenuInput) => ({
  // TODO(BACKEND-SYNC): OpenAPI hanya punya category MINUMAN/MAKANAN dan price, belum harga Shopee/takaran.
  name: d.nama,
  category: d.kategori === "jasuke" ? "MAKANAN" : "MINUMAN",
  price: d.harga.toko,
  isActive: d.aktif,
  isAssumed: d.sumberTakaran === "asumsi",
})
const bodyBahan = (d: BahanInput) => ({
  // TODO(BACKEND-SYNC): OpenAPI belum punya presisi/toleransiSelisih.
  name: d.nama,
  unit: d.satuan,
  currentStock: d.stokAwal ?? 0,
  minStock: d.stokMinimum,
})

export function useMenus(opts: { aktif?: boolean } = {}) {
  return useQuery({
    queryKey: qk.menus(opts.aktif),
    queryFn: () => http.get<unknown[]>("/menu-items", { params: opts.aktif ? {} : { includeInactive: true } }).then((r) => r.data.map(mapMenu)),
  })
}

export function useIngredients() {
  return useQuery({
    queryKey: qk.ingredients,
    queryFn: () => http.get<unknown[]>("/ingredients").then((r) => r.data.map(mapBahan)),
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  })
}

export function useMovements(bahanId: string | null) {
  return useQuery({
    queryKey: qk.movements(bahanId ?? ""),
    queryFn: () => http.get<unknown[]>("/stock/movements", { params: { ingredientId: Number(bahanId) } }).then((r) => r.data.map(mapMutasi)),
    enabled: !!bahanId,
  })
}

// TODO(BACKEND-SYNC): /stock/risk tidak ada di OpenAPI v1. Dikembalikan kosong tanpa memanggil server.
export function useRisk() {
  return useQuery({ queryKey: qk.risk, queryFn: async () => [] as RisikoStok[] })
}

export function useSaveMenu() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id?: string; data: MenuInput }) =>
      (id ? http.put<unknown>(`/menu-items/${id}`, bodyMenu(data)) : http.post<unknown>("/menu-items", bodyMenu(data))).then((r) => mapMenu(r.data)),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.menusAll }),
  })
}

export function useMenuStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, aktif }: { id: string; aktif: boolean }) =>
      (aktif ? http.put<unknown>(`/menu-items/${id}`, { isActive: true }) : http.delete<unknown>(`/menu-items/${id}`)).then((r) => mapMenu(r.data)),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.menusAll }),
  })
}

export function useSaveBahan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id?: string; data: BahanInput }) =>
      (id ? http.put<unknown>(`/ingredients/${id}`, bodyBahan(data)) : http.post<unknown>("/ingredients", bodyBahan(data))).then((r) => mapBahan(r.data)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.ingredients })
      qc.invalidateQueries({ queryKey: qk.menusAll })
    },
  })
}

export function useBahanStatus() {
  const qc = useQueryClient()
  return useMutation({
    // TODO(BACKEND-SYNC): DELETE /ingredients/{id} menghapus permanen, bukan menonaktifkan. Header UI perlu menyesuaikan.
    mutationFn: ({ id }: { id: string; aktif: boolean }) => http.delete<unknown>(`/ingredients/${id}`).then(() => undefined),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.ingredients })
      qc.invalidateQueries({ queryKey: qk.menusAll })
    },
  })
}

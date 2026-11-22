import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toApiError } from "@/lib/api-error"
import { http } from "@/lib/axios"
import type { BarangMasukInput, BuatPesananInput, Halaman, Kanal, NamaShift, Pesanan, PratinjauBukaShift, TutupShiftInput } from "@/types/domain"
import { mapPesanan, mapRekapShift, mapShift } from "./mappers"
import { qk } from "./query-keys"

const nomorShift = (n: NamaShift) => n === "pagi" ? 1 : n === "siang" ? 2 : 3

export function useActiveShift() { return useQuery({ queryKey: qk.shiftActive, queryFn: () => http.get<unknown>("/shifts/current").then((r) => r.data === null ? null : mapShift(r.data)), staleTime: 15_000 }) }
// TODO(BACKEND-SYNC): opening preview tidak ada di OpenAPI; tampilkan formulir buka shift tanpa preview.
export function useOpeningPreview(enabled = true) { return useQuery({ queryKey: qk.shiftPreview, queryFn: async () => null as PratinjauBukaShift | null, enabled: false && enabled }) }
export function useOpenShift() { const qc = useQueryClient(); return useMutation({ mutationFn: (b: { nama: NamaShift; konfirmasiStokAwal: true }) => http.post<unknown>("/shifts/open", { shiftNumber: nomorShift(b.nama) }).then((r) => mapShift(r.data)), onSuccess: (shift) => { qc.setQueryData(qk.shiftActive, shift); qc.invalidateQueries({ queryKey: qk.shiftsAll }); qc.invalidateQueries({ queryKey: qk.recapsAll }) } }) }
export function useShiftSummary(id: string | undefined) { return useQuery({ queryKey: qk.shiftSummary(id ?? ""), queryFn: () => http.get<unknown>(`/shifts/${id}`).then((r) => mapRekapShift(r.data)), enabled: !!id }) }
export function useShiftRecap(id: string | undefined) { return useQuery({ queryKey: qk.shiftRecap(id ?? ""), queryFn: () => http.get<unknown>(`/shifts/${id}`).then((r) => mapRekapShift(r.data)), enabled: !!id }) }
export function useCloseShift() { const qc = useQueryClient(); return useMutation({ mutationFn: ({ id, data }: { id: string; data: TutupShiftInput }) => http.post<{ shift: unknown; dailyRecap: unknown | null }>(`/shifts/${id}/close`, { counts: data.stokFisik.map((x) => ({ ingredientId: Number(x.bahanId), physicalStock: x.jumlah })) }).then((r) => mapRekapShift(r.data.shift)), onSuccess: (rekap) => { qc.setQueryData(qk.shiftActive, null); qc.setQueryData(qk.shiftRecap(rekap.shiftId), rekap); qc.invalidateQueries({ queryKey: qk.shiftsAll }); qc.invalidateQueries({ queryKey: qk.ingredients }); qc.invalidateQueries({ queryKey: qk.menusAll }); qc.invalidateQueries({ queryKey: qk.recapsAll }) } }) }
export interface DaftarPesanan extends Halaman<Pesanan> { ringkasan?: { jumlahPesanan: number; omzet: number; omzetPerKanal: Record<Kanal, number> } }
// TODO(BACKEND-SYNC): Q-03 diputuskan boleh batal hanya sebelum pesanan diproses. OpenAPI v1 belum punya
// endpoint pembatalan maupun status proses pesanan; jangan tampilkan aksi batal sampai kontrak tersedia.
// Saat endpoint ada, backend wajib memulihkan stok atomik dan menolak batal untuk pesanan yang sudah diproses.
export function useOrders(f: { shiftId?: string; tanggal?: string; page?: number; limit?: number }, enabled = true) { return useQuery({ queryKey: qk.orders(f), queryFn: () => http.get<{ items: unknown[]; pagination: { page: number; limit: number; total: number } }>("/orders", { params: { limit: 20, ...f, date: f.tanggal } }).then((r) => { const items = r.data.items.map(mapPesanan); return { ...r.data.pagination, items } as DaftarPesanan }), placeholderData: keepPreviousData, enabled }) }
function invalidasiSetelahMutasiStok(qc: ReturnType<typeof useQueryClient>) { qc.invalidateQueries({ queryKey: qk.ingredients }); qc.invalidateQueries({ queryKey: qk.menusAll }); qc.invalidateQueries({ queryKey: qk.shiftsAll }); qc.invalidateQueries({ queryKey: qk.recapsAll }) }
const sudahTersimpan = (e: unknown) => toApiError(e).code === "DUPLICATE_REQUEST"
/** Body POST /orders sesuai OpenAPI. `clientRequestId` dipertahankan lintas retry agar pesanan tidak dobel (POS-06). */
export function bodyPesanan(b: BuatPesananInput) { return { clientRequestId: b.clientRequestId, channel: b.kanal === "shopee_food" ? "SHOPEE_FOOD" : "STORE", items: b.items.map((x) => ({ menuItemId: Number(x.menuId), quantity: x.jumlah })) } }
export function useCreateOrder() { const qc = useQueryClient(); const segarkan = () => { qc.invalidateQueries({ queryKey: qk.ordersAll }); invalidasiSetelahMutasiStok(qc) }; return useMutation({ mutationFn: (b: BuatPesananInput) => http.post<{ order: unknown }>("/orders", bodyPesanan(b)).then((r) => mapPesanan(r.data.order)), onSuccess: segarkan, onError: (e) => { if (sudahTersimpan(e)) segarkan() } }) }
export function useStockIn() { const qc = useQueryClient(); return useMutation({ mutationFn: (b: BarangMasukInput) => http.post("/stock/incoming", { items: b.items.map((x) => ({ ingredientId: Number(x.bahanId), quantity: x.jumlah, note: x.catatan })) }).then((r) => r.data), onSuccess: () => invalidasiSetelahMutasiStok(qc), onError: (e) => { if (sudahTersimpan(e)) invalidasiSetelahMutasiStok(qc) } }) }

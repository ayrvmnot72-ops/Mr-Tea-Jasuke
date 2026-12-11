/**
 * Aturan bisnis tiruan. Meniru perilaku yang diharapkan dari backend Express,
 * dalam bentuk DTO OpenAPI (integer ID, enum UPPERCASE, camelCase).
 */
import { subDays } from "date-fns"
import { type Db, type DbIngredient, type DbShift, tgl } from "./db"

const bulat = (n: number, p = 2) => Math.round(n * 10 ** p) / 10 ** p

// ---------- stok status ----------
export function hitungStatus(b: DbIngredient): "AMAN" | "WASPADA" | "KRITIS" {
  if (b.currentStock <= b.criticalStock) return "KRITIS"
  if (b.currentStock <= b.minStock) return "WASPADA"
  return "AMAN"
}

export function jenisRisiko(rasio: number): "AMAN" | "WASPADA" | "KRITIS" {
  return rasio <= 1.2 ? "KRITIS" : rasio <= 2 ? "WASPADA" : "AMAN"
}

// ---------- shift ----------
export const shiftAktif = (db: Db) => db.shifts.find((s) => s.status === "OPEN") ?? null

export function hitungOmzetShift(db: Db, s: DbShift) {
  const orders = db.orders.filter((o) => o.shiftId === s.id && o.status === "COMPLETED")
  const omzetPerKanal: Record<"STORE" | "SHOPEE_FOOD", number> = { STORE: 0, SHOPEE_FOOD: 0 }
  for (const o of orders) omzetPerKanal[o.channel] += o.totalAmount
  return { omzet: omzetPerKanal.STORE + omzetPerKanal.SHOPEE_FOOD, omzetPerKanal, jumlah: orders.length }
}

export function hitungExpectedStock(db: Db, shift: DbShift, ingredientId: number, opening: number) {
  const gerak = db.movements.filter((m) => m.shiftId === shift.id && m.ingredientId === ingredientId)
  return bulat(opening + gerak.reduce((a, m) => a + m.quantity, 0))
}

export function refreshStockCounts(db: Db, shift: DbShift) {
  for (const sc of shift.stockCounts) {
    sc.expectedStock = hitungExpectedStock(db, shift, sc.ingredientId, sc.openingStock)
  }
}

export function rekapShift(db: Db, s: DbShift) {
  const omzet = hitungOmzetShift(db, s)
  refreshStockCounts(db, s)
  return {
    shift: {
      ...s,
      totalRevenue: omzet.omzet,
      totalOrders: omzet.jumlah,
    },
    omzet,
  }
}

export function hitungOmzetHarian(db: Db, tanggal: string) {
  const ids = new Set(db.shifts.filter((s) => s.date === tanggal && s.status === "CLOSED").map((s) => s.id))
  const orders = db.orders.filter((o) => ids.has(o.shiftId) && o.status === "COMPLETED")
  const perKanal: Record<string, number> = { STORE: 0, SHOPEE_FOOD: 0 }
  const perPembayaran: Record<string, number> = { CASH: 0, QRIS: 0 }
  const perShift: Record<string, number> = {}
  for (const o of orders) {
    perKanal[o.channel] = (perKanal[o.channel] ?? 0) + o.totalAmount
    perPembayaran[o.paymentMethod] = (perPembayaran[o.paymentMethod] ?? 0) + o.totalAmount
    perShift[String(o.shiftId)] = (perShift[String(o.shiftId)] ?? 0) + o.totalAmount
  }
  const total = Object.values(perKanal).reduce((a, b) => a + b, 0)
  return { total, perKanal, perPembayaran, perShift, jumlah: orders.length }
}

export function rekapHarian(db: Db, tanggal: string) {
  const omzet = hitungOmzetHarian(db, tanggal)
  const ids = new Set(db.shifts.filter((s) => s.date === tanggal && s.status === "CLOSED").map((s) => s.id))
  const orders = db.orders.filter((o) => ids.has(o.shiftId) && o.status === "COMPLETED")
  const menuMap = new Map<number, { menuItemId: number; name: string; totalQty: number; totalRevenue: number }>()
  for (const o of orders) for (const it of o.items) {
    const cur = menuMap.get(it.menuItemId) ?? { menuItemId: it.menuItemId, name: it.menuName, totalQty: 0, totalRevenue: 0 }
    cur.totalQty += it.quantity
    cur.totalRevenue += it.subtotal
    menuMap.set(it.menuItemId, cur)
  }
  const totalSelisih = db.movements
    .filter((m) => m.shiftId != null && ids.has(m.shiftId) && m.type === "ADJUSTMENT")
    .reduce((a, m) => a + m.quantity, 0)
  const top = [...menuMap.values()].sort((a, b) => b.totalRevenue - a.totalRevenue).slice(0, 5)
  return {
    totalRevenue: omzet.total,
    totalOrders: omzet.jumlah,
    revenueByChannel: omzet.perKanal,
    revenueByPayment: omzet.perPembayaran,
    revenueByShift: omzet.perShift,
    topMenu: top,
    totalStockDifference: bulat(totalSelisih),
    shopeeFee: null,
  }
}

// ---------- forecast / perkiraan ----------
export function pemakaianHarian(db: Db, ingredientId: number, hari: number): { tanggal: string; aktual: number }[] {
  const hariIni = new Date()
  const out: { tanggal: string; aktual: number }[] = []
  for (let i = hari; i >= 1; i--) {
    const t = tgl(subDays(hariIni, i))
    const total = db.movements
      .filter((m) => m.type === "SALE" && m.ingredientId === ingredientId && m.createdAt.slice(0, 10) === t)
      .reduce((a, m) => a + Math.abs(m.quantity), 0)
    out.push({ tanggal: t, aktual: bulat(total) })
  }
  return out
}

export function perkiraanBesok(db: Db, ingredientId: number, untuk: Date): number {
  const riwayat = pemakaianHarian(db, ingredientId, 14)
  const tujuh = riwayat.slice(-7)
  const rata = tujuh.reduce((a, r) => a + r.aktual, 0) / Math.max(1, tujuh.length)
  const akhirPekan = [0, 6].includes(untuk.getDay())
  return bulat(rata * (akhirPekan ? 1.22 : 0.94))
}

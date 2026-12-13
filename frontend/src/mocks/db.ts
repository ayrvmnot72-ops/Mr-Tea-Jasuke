/**
 * Basis data tiruan di memori, disimpan ke localStorage agar demo bertahan saat dimuat ulang.
 * Seluruh ID sekarang INTEGER sesuai OpenAPI backend. Koleksi: users, ingredients, menuItems,
 * movements (audit stok), orders, shifts, logs (inference/chat), config.
 * ID di-generate per koleksi dengan counter `seq`.
 */
import { format, setHours, setMinutes, subDays } from "date-fns"

export type Role = "OWNER" | "EMPLOYEE"
export type ShiftStatus = "OPEN" | "CLOSED"
export type MovementType = "INCOMING" | "SALE" | "ADJUSTMENT"
export type MenuCategory =
  | "MINUMAN_REGULER" | "MINUMAN_JUMBO" | "MINUMAN_VARIAN" | "MINUMAN_VARIAN_JUMBO"
  | "JASUKE" | "SNACK_MAKANAN" | "LAIN_LAIN"
export type PriceSource = "ASLI" | "ASUMSI"
export type RecipeSource = "ASUMSI_RESEP" | "KONFIRMASI_PIC"
export type StockStatus = "AMAN" | "WASPADA" | "KRITIS"
export type Unit = "gram" | "ml" | "pcs" | "porsi"
export type Channel = "STORE" | "SHOPEE_FOOD"
export type PaymentMethod = "CASH" | "QRIS"

export interface DbUser { id: number; name: string; username: string; password: string; role: Role }
export interface DbIngredient {
  id: number; code: string; name: string; unit: Unit; currentStock: number; minStock: number
  criticalStock: number; isLow: boolean; status: StockStatus; defaultOpeningStock?: number
}
export interface DbRecipeItem { ingredientId: number; quantity: number }
export interface DbMenuItem {
  id: number; code?: string; name: string; category: MenuCategory; price: number; isActive: boolean
  priceSource: PriceSource; recipeSource: RecipeSource; recipe: DbRecipeItem[]
  hargaShopee?: number | null; bisaAturGula?: boolean; fotoUrl?: string
}
export interface DbShiftStockCount {
  id: number; shiftId: number; ingredientId: number; ingredientName: string; unit: string
  openingStock: number; incomingStock: number; usedStock: number; expectedStock: number
  physicalStock?: number; difference?: number
}
export interface DbShift {
  id: number; date: string; shiftNumber: 1 | 2 | 3; status: ShiftStatus
  openedById: number; openedByName: string; openedAt: string; closedAt: string | null
  totalRevenue: number; totalOrders: number; stockCounts: DbShiftStockCount[]
}
export interface DbOrderItem { id: number; menuItemId: number; menuName: string; quantity: number; unitPrice: number; subtotal: number }
export interface DbOrder {
  id: number; shiftId: number; createdById: number; createdByName: string; channel: Channel
  paymentMethod: PaymentMethod; status: "COMPLETED" | "CANCELLED"; totalAmount: number
  cancelledAt: string | null; cancelledById?: number | null; cancelReason?: string | null
  createdAt: string; items: DbOrderItem[]
}
export interface DbMovement {
  id: number; ingredientId: number; ingredientName: string; type: MovementType; quantity: number
  orderId: number | null; shiftId: number | null; note: string | null; createdById: number | null; createdAt: string
}
export interface DbInferenceLog {
  id: number; type: "CHAT" | "FORECAST"; sessionId: string | null; userId: number
  question: string | null; answer: string | null; intent: string | null; refused: boolean
  sources: { type: string; title: string; section?: string | null }[]
  provider: string | null; modelVersion: string | null; latencyMs: number | null; createdAt: string
}
export interface DbConfig { stockRiskModel: boolean; ollamaFallback: boolean; dashboardEmbed: boolean; dashboardUrl: string | null }
export interface Db {
  versi: number
  users: DbUser[]
  ingredients: DbIngredient[]
  menuItems: DbMenuItem[]
  movements: DbMovement[]
  orders: DbOrder[]
  shifts: DbShift[]
  logs: DbInferenceLog[]
  config: DbConfig
  seq: Record<string, number>
}

const KUNCI = "mrtea-mock-db"
const VERSI = 8

export const pad = (n: number, w = 3) => String(n).padStart(w, "0")
export const tgl = (d: Date) => format(d, "yyyy-MM-dd")

function rng(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const bulat = (n: number, p = 2) => Math.round(n * 10 ** p) / 10 ** p

function stokStatus(stok: number, min: number, crit: number): StockStatus {
  if (stok <= crit) return "KRITIS"
  if (stok <= min) return "WASPADA"
  return "AMAN"
}
function isLow(stok: number, min: number) { return stok <= min }

const BAHAN: DbIngredient[] = [
  { id: 1, code: "BHN-01", name: "Teh bubuk melati", unit: "gram", currentStock: 1800, minStock: 300, criticalStock: 100, defaultOpeningStock: 1800, isLow: false, status: "AMAN" },
  { id: 2, code: "BHN-02", name: "Gula pasir", unit: "gram", currentStock: 7000, minStock: 1500, criticalStock: 500, defaultOpeningStock: 7000, isLow: false, status: "AMAN" },
  { id: 3, code: "BHN-03", name: "Gelas plastik 16 oz", unit: "pcs", currentStock: 320, minStock: 60, criticalStock: 20, defaultOpeningStock: 320, isLow: false, status: "AMAN" },
  { id: 4, code: "BHN-04", name: "Susu kental manis", unit: "ml", currentStock: 3000, minStock: 600, criticalStock: 200, defaultOpeningStock: 3000, isLow: false, status: "AMAN" },
]
for (const b of BAHAN) { b.isLow = isLow(b.currentStock, b.minStock); b.status = stokStatus(b.currentStock, b.minStock, b.criticalStock) }

const JASUKE_Resep: DbRecipeItem[] = [
  { ingredientId: 2, quantity: 20 }, { ingredientId: 4, quantity: 20 }, { ingredientId: 3, quantity: 1 },
]
const MENUS: DbMenuItem[] = [
  { id: 1, code: "MNU-01", name: "Teh Original", category: "MINUMAN_REGULER", price: 3000, isActive: true, priceSource: "ASLI", recipeSource: "KONFIRMASI_PIC",
    recipe: [{ ingredientId: 1, quantity: 8 }, { ingredientId: 2, quantity: 20 }, { ingredientId: 3, quantity: 1 }], hargaShopee: 4000, bisaAturGula: true },
  { id: 2, code: "MNU-02", name: "Jasuke Original", category: "JASUKE", price: 8000, isActive: true, priceSource: "ASLI", recipeSource: "KONFIRMASI_PIC",
    recipe: [...JASUKE_Resep], hargaShopee: 10000, bisaAturGula: false },
  { id: 3, code: "MNU-03", name: "Paket Teh + Jasuke", category: "SNACK_MAKANAN", price: 10000, isActive: true, priceSource: "ASUMSI", recipeSource: "ASUMSI_RESEP",
    recipe: [{ ingredientId: 1, quantity: 8 }, { ingredientId: 2, quantity: 20 }, { ingredientId: 4, quantity: 20 }, { ingredientId: 3, quantity: 2 }],
    hargaShopee: null, bisaAturGula: false },
]

const USERS: DbUser[] = [
  { id: 1, name: "Pemilik Toko", username: "owner", password: "owner123", role: "OWNER" },
  { id: 2, name: "Kasir", username: "kasir", password: "kasir123", role: "EMPLOYEE" },
]

const JAM: Record<number, [number, number]> = { 1: [7, 13], 2: [13, 18], 3: [18, 22] }

function nextId(db: Db, koleksi: string) {
  db.seq[koleksi] = (db.seq[koleksi] ?? 0) + 1
  return db.seq[koleksi]
}

function bahanById(db: Db, id: number) { return db.ingredients.find((b) => b.id === id) }

function hitungStokSistem(db: Db, shiftId: number, ingredientId: number, opening: number) {
  const gerak = db.movements.filter((m) => m.shiftId === shiftId && m.ingredientId === ingredientId)
  const total = gerak.reduce((a, m) => a + m.quantity, 0)
  return bulat(opening + total)
}

function buildStockCounts(db: Db, shift: DbShift, bahan: DbIngredient[]): DbShiftStockCount[] {
  return bahan.map((b) => {
    const opening = b.currentStock
    return {
      id: nextId(db, "sc"), shiftId: shift.id, ingredientId: b.id, ingredientName: b.name, unit: b.unit,
      openingStock: opening, incomingStock: 0, usedStock: 0, expectedStock: opening,
      physicalStock: undefined, difference: undefined,
    }
  })
}

function seed(): Db {
  const r = rng(20261120)
  const db: Db = {
    versi: VERSI,
    users: structuredClone(USERS),
    ingredients: structuredClone(BAHAN),
    menuItems: structuredClone(MENUS),
    movements: [], orders: [], shifts: [], logs: [],
    config: { stockRiskModel: true, ollamaFallback: false, dashboardEmbed: true, dashboardUrl: null },
    seq: {},
  }
  const hariIni = new Date()
  const HARI = 13

  // 13 hari ke belakang: tiap hari 3 shift CLOSED + penjualan kecil -> gerak SALE tiap hari
  for (let h = HARI; h >= 1; h--) {
    const hari = subDays(hariIni, h)
    const tanggal = tgl(hari)
    const bahanSehari = structuredClone(db.ingredients)

    for (const shiftNumber of [1, 2, 3] as const) {
      const [mulai, selesai] = JAM[shiftNumber]
      const pembuka = db.users[1].name
      const dibuka = setMinutes(setHours(hari, mulai), Math.floor(r() * 8))
      const shift: DbShift = {
        id: nextId(db, "shifts"), date: tanggal, shiftNumber, status: "CLOSED",
        openedById: db.users[1].id, openedByName: pembuka, openedAt: dibuka.toISOString(),
        closedAt: null, totalRevenue: 0, totalOrders: 0, stockCounts: [],
      }
      shift.stockCounts = buildStockCounts(db, shift, bahanSehari)

      // beberapa pesanan kecil per shift
      const nOrder = Math.floor(1 + r() * 3)
      let omzet = 0
      let totalOrder = 0
      for (let i = 0; i < nOrder; i++) {
        const m = db.menuItems[Math.floor(r() * db.menuItems.length)]
        if (!m.isActive) continue
        const qty = r() < 0.8 ? 1 : 2
        // cek stok cukup
        const cukup = m.recipe.every((rc) => (bahanById(db, rc.ingredientId)?.currentStock ?? 0) >= rc.quantity * qty)
        if (!cukup) continue
        const createdAt = new Date(dibuka.getTime() + Math.floor((selesai - mulai) * 60_000 * r())).toISOString()
        const item: DbOrderItem = {
          id: nextId(db, "orderItems"), menuItemId: m.id, menuName: m.name, quantity: qty,
          unitPrice: m.price, subtotal: m.price * qty,
        }
        omzet += item.subtotal
        totalOrder += 1
        const order: DbOrder = {
          id: nextId(db, "orders"), shiftId: shift.id, createdById: db.users[1].id, createdByName: pembuka,
          channel: r() < 0.7 ? "STORE" : "SHOPEE_FOOD", paymentMethod: r() < 0.6 ? "CASH" : "QRIS",
          status: "COMPLETED", totalAmount: item.subtotal, cancelledAt: null, createdAt, items: [item],
        }
        db.orders.push(order)
        for (const rc of m.recipe) {
          const b = bahanById(db, rc.ingredientId)!
          const pakai = bulat(rc.quantity * qty, 2)
          b.currentStock = bulat(b.currentStock - pakai, 2)
          const sc = shift.stockCounts.find((s) => s.ingredientId === b.id)!
          sc.usedStock = bulat(sc.usedStock + pakai)
          sc.expectedStock = hitungStokSistem(db, shift.id, b.id, sc.openingStock)
          db.movements.push({
            id: nextId(db, "movements"), ingredientId: b.id, ingredientName: b.name, type: "SALE",
            quantity: -pakai, orderId: order.id, shiftId: shift.id, note: `Penjualan ${order.id}`,
            createdById: order.createdById, createdAt,
          })
        }
      }
      shift.totalRevenue = omzet
      shift.totalOrders = totalOrder

      // tutup shift: fisik ~= sistem, buat ADJUSTMENT untuk selisih kecil
      const ditutup = setMinutes(setHours(hari, selesai), Math.floor(r() * 10))
      for (const sc of shift.stockCounts) {
        const b = bahanById(db, sc.ingredientId)!
        const sistem = hitungStokSistem(db, shift.id, b.id, sc.openingStock)
        sc.expectedStock = sistem
        let fisik = bulat(sistem * (0.98 + r() * 0.04))
        if (fisik < 0) fisik = 0
        const selisih = bulat(fisik - sistem)
        sc.physicalStock = fisik
        sc.difference = selisih
        if (selisih !== 0) {
          db.movements.push({
            id: nextId(db, "movements"), ingredientId: b.id, ingredientName: b.name, type: "ADJUSTMENT",
            quantity: selisih, orderId: null, shiftId: shift.id, note: `Tutup shift ${shiftNumber}`,
            createdById: db.users[1].id, createdAt: ditutup.toISOString(),
          })
          b.currentStock = fisik
        }
      }
      shift.status = "CLOSED"
      shift.closedAt = ditutup.toISOString()
      db.shifts.push(shift)
    }
  }

  // Hari ini: satu shift OPEN (pagi)
  const sekarang = new Date()
  const tanggalIni = tgl(sekarang)
  const shiftIni: DbShift = {
    id: nextId(db, "shifts"), date: tanggalIni, shiftNumber: 1, status: "OPEN",
    openedById: db.users[1].id, openedByName: db.users[1].name, openedAt: setMinutes(setHours(sekarang, 7), 0).toISOString(),
    closedAt: null, totalRevenue: 0, totalOrders: 0, stockCounts: [],
  }
  const bahanIni = structuredClone(db.ingredients)
  shiftIni.stockCounts = buildStockCounts(db, shiftIni, bahanIni)
  db.shifts.push(shiftIni)

  // sejumlah order hari ini di shift bukaan
  for (let i = 0; i < 3; i++) {
    const m = db.menuItems[Math.floor(r() * db.menuItems.length)]
    if (!m.isActive) continue
    const qty = 1
    const cukup = m.recipe.every((rc) => (bahanById(db, rc.ingredientId)?.currentStock ?? 0) >= rc.quantity * qty)
    if (!cukup) continue
    const createdAt = new Date(setHours(setMinutes(sekarang, 0), 9).getTime() + i * 15 * 60_000).toISOString()
    const item: DbOrderItem = { id: nextId(db, "orderItems"), menuItemId: m.id, menuName: m.name, quantity: qty, unitPrice: m.price, subtotal: m.price * qty }
    const order: DbOrder = {
      id: nextId(db, "orders"), shiftId: shiftIni.id, createdById: db.users[1].id, createdByName: db.users[1].name,
      channel: "STORE", paymentMethod: "CASH", status: "COMPLETED", totalAmount: item.subtotal, cancelledAt: null, createdAt, items: [item],
    }
    db.orders.push(order)
    shiftIni.totalRevenue += item.subtotal
    shiftIni.totalOrders += 1
    for (const rc of m.recipe) {
      const b = bahanById(db, rc.ingredientId)!
      const pakai = bulat(rc.quantity * qty, 2)
      b.currentStock = bulat(b.currentStock - pakai, 2)
      const sc = shiftIni.stockCounts.find((s) => s.ingredientId === b.id)!
      sc.usedStock = bulat(sc.usedStock + pakai)
      sc.expectedStock = hitungStokSistem(db, shiftIni.id, b.id, sc.openingStock)
      db.movements.push({
        id: nextId(db, "movements"), ingredientId: b.id, ingredientName: b.name, type: "SALE", quantity: -pakai,
        orderId: order.id, shiftId: shiftIni.id, note: `Penjualan ${order.id}`, createdById: order.createdById, createdAt,
      })
    }
  }

  // normalisasi status isLow pada bahan akhir seed
  for (const b of db.ingredients) { b.isLow = isLow(b.currentStock, b.minStock); b.status = stokStatus(b.currentStock, b.minStock, b.criticalStock) }
  return db
}

let cache: Db | null = null

function isShapeBaru(db: unknown): db is Db {
  const d = db as Db | null
  if (!d || typeof d.versi !== "number" || !Array.isArray(d.users) || !Array.isArray(d.ingredients)) return false
  if (d.versi !== VERSI) return false
  if (d.users.length === 0 || typeof d.users[0].id !== "number") return false
  if (d.ingredients.length === 0 || typeof d.ingredients[0].id !== "number") return false
  if (!Array.isArray(d.movements) || !Array.isArray(d.orders) || !Array.isArray(d.shifts) || !Array.isArray(d.logs)) return false
  return true
}

export function getDb(): Db {
  if (cache) return cache
  try {
    const raw = localStorage.getItem(KUNCI)
    if (raw) {
      const parsed = JSON.parse(raw) as unknown
      if (isShapeBaru(parsed)) { cache = parsed; return cache }
    }
  } catch {
    // localStorage tidak tersedia, pakai data baru
  }
  cache = seed()
  simpanDb()
  return cache
}

export function simpanDb() {
  if (!cache) return
  try { localStorage.setItem(KUNCI, JSON.stringify(cache)) } catch { /* abaikan */ }
}

export function resetDb() {
  try { localStorage.removeItem(KUNCI) } catch { /* abaikan */ }
  cache = null
  return getDb()
}

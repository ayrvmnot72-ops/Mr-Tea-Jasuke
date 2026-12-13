import { parseISO, subDays } from "date-fns"
import {
  type Db, type DbConfig, type DbIngredient, type DbMenuItem, type DbOrder, type DbShift,
  getDb, pad, simpanDb, tgl,
} from "./db"
import {
  hitungOmzetShift, hitungStatus, jenisRisiko, perkiraanBesok, rekapHarian, refreshStockCounts, shiftAktif,
} from "./logic"
import { jawab } from "./chat-brain"
import { scenario } from "./scenario"

export class MockHttpError {
  status: number
  body: unknown
  constructor(status: number, code: string, message: string, extra: Record<string, unknown> = {}) {
    this.status = status
    this.body = { success: false, message, code, data: null, errors: (extra.errors as unknown) ?? null, ...extraWithoutErrors(extra) }
  }
}
function extraWithoutErrors(extra: Record<string, unknown>) {
  const { errors: _e, ...rest } = extra
  return rest
}

export interface Req {
  method: string
  path: string
  params: Record<string, string>
  query: URLSearchParams
  body: any
  token: string | null
}

type Handler = (req: Req, db: Db) => unknown
const routes: { method: string; pattern: RegExp; keys: string[]; status: number; handler: Handler }[] = []

function route(method: string, path: string, handler: Handler, status = 200) {
  const keys: string[] = []
  const pattern = new RegExp("^" + path.replace(/:(\w+)/g, (_m, k) => {
    keys.push(k)
    return k === "id" ? "(\\d+)" : "([^/]+)"
  }) + "$")
  routes.push({ method, pattern, keys, status, handler })
}

export function match(method: string, path: string) {
  for (const r of routes) {
    if (r.method !== method) continue
    const m = path.match(r.pattern)
    if (m) return { handler: r.handler, status: r.status, params: Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])])) }
  }
  return null
}

export function runWithStatus(req: Req) {
  const found = match(req.method, req.path)
  if (!found) throw new MockHttpError(404, "NOT_FOUND", `Endpoint ${req.method} ${req.path} tidak ada di mock`)
  const db = getDb()
  const data = found.handler({ ...req, params: found.params }, db)
  simpanDb()
  return { status: found.status, data }
}

export function run(req: Req) {
  return runWithStatus(req).data
}

// ---------- utilitas ----------
const bulat = (n: number, p = 2) => Math.round(n * 10 ** p) / 10 ** p

function user(req: Req, db: Db) {
  const id = Number(req.token?.replace("mock.", ""))
  const u = db.users.find((x) => x.id === id)
  if (!u) throw new MockHttpError(401, "UNAUTHORIZED", "Sesi berakhir, silakan masuk lagi.")
  return u
}
function pemilik(req: Req, db: Db) {
  const u = user(req, db)
  if (u.role !== "OWNER") throw new MockHttpError(403, "FORBIDDEN", "Hanya pemilik yang dapat mengakses data ini.")
  return u
}
function butuhShift(db: Db) {
  const s = shiftAktif(db)
  if (!s) throw new MockHttpError(409, "NO_ACTIVE_SHIFT", "Belum ada shift aktif. Buka shift terlebih dahulu.")
  return s
}
function validasi(errors: { field: string; message: string }[]) {
  if (errors.length) throw new MockHttpError(400, "VALIDATION_ERROR", errors[0].message, { errors })
}
function aiGagal() {
  if (scenario() === "ai-down") throw new MockHttpError(503, "AI_UNAVAILABLE", "Layanan AI sedang tidak tersedia.")
}
const kosong = () => scenario() === "empty"

const intId = (s: string) => Number(s)
function bahanById(db: Db, id: number) { return db.ingredients.find((b) => b.id === id) }
function menuById(db: Db, id: number) { return db.menuItems.find((m) => m.id === id) }
function nextSeq(db: Db, k: string) { db.seq[k] = (db.seq[k] ?? 0) + 1; return db.seq[k] }

/** Shape IngredientDto biar konsisten. */
function bahanDto(b: DbIngredient) {
  return {
    id: b.id, code: b.code, name: b.name, unit: b.unit, currentStock: b.currentStock,
    minStock: b.minStock, criticalStock: b.criticalStock, isLow: b.isLow, status: b.status,
    defaultOpeningStock: b.defaultOpeningStock ?? b.currentStock,
  }
}
function segarkanBahan(b: DbIngredient) {
  b.isLow = b.currentStock <= b.minStock
  b.status = hitungStatus(b)
}
function menuResult(m: DbMenuItem) {
  return {
    id: m.id, code: m.code, name: m.name, category: m.category, price: m.price, isActive: m.isActive,
    priceSource: m.priceSource, recipeSource: m.recipeSource,
    hargaShopee: m.hargaShopee ?? null, bisaAturGula: m.bisaAturGula ?? false, fotoUrl: m.fotoUrl,
    recipe: m.recipe.map((r) => ({ ingredientId: r.ingredientId, quantity: r.quantity })),
  }
}
function shiftDto(db: Db, s: DbShift, withCounts = true) {
  const omzet = hitungOmzetShift(db, s)
  return {
    id: s.id, date: s.date, shiftNumber: s.shiftNumber, status: s.status,
    openedById: s.openedById, openedByName: s.openedByName, openedAt: s.openedAt,
    closedById: s.closedAt ? s.openedById : null, closedAt: s.closedAt,
    totalRevenue: omzet.omzet, totalOrders: omzet.jumlah,
    stockCounts: withCounts ? s.stockCounts.map((c) => ({ ...c })) : undefined,
  }
}
function orderDto(o: DbOrder) {
  return {
    id: o.id, shiftId: o.shiftId, createdById: o.createdById, createdByName: o.createdByName,
    channel: o.channel, paymentMethod: o.paymentMethod, status: o.status, totalAmount: o.totalAmount,
    cancelledAt: o.cancelledAt, createdAt: o.createdAt,
    items: o.items.map((it) => ({ ...it })),
  }
}
function lowStock(db: Db) {
  return db.ingredients.filter((b) => b.isLow).map(bahanDto)
}

// ---------- auth ----------
route("GET", "/health", () => ({ ok: true }))

route("POST", "/auth/login", (req, db) => {
  const { username, password } = req.body ?? {}
  const u = db.users.find((x) => x.username === String(username ?? "").trim().toLowerCase())
  if (!u || u.password !== password) throw new MockHttpError(401, "INVALID_CREDENTIALS", "Nama pengguna atau kata sandi salah.")
  return { token: `mock.${u.id}`, user: { id: u.id, name: u.name, username: u.username, role: u.role } }
})
route("GET", "/auth/me", (req, db) => {
  const u = user(req, db)
  return { id: u.id, name: u.name, username: u.username, role: u.role }
})
route("POST", "/auth/logout", () => null)

// ---------- menu ----------
route("GET", "/menu-items", (req, db) => {
  user(req, db)
  if (kosong()) return []
  const inaktif = req.query.get("includeInactive") === "true"
  const kategori = req.query.get("category")
  const cari = req.query.get("search")?.toLowerCase()
  let list = db.menuItems
  if (!inaktif) list = list.filter((m) => m.isActive)
  if (kategori) list = list.filter((m) => m.category === kategori)
  if (cari) list = list.filter((m) => m.name.toLowerCase().includes(cari))
  return list.map((m) => menuResult(m))
})

function cekMenu(db: Db, body: any, id?: number) {
  const errors: { field: string; message: string }[] = []
  const name = String(body?.name ?? "").trim()
  if (!name) errors.push({ field: "name", message: "Nama menu wajib diisi." })
  if (db.menuItems.some((m) => m.id !== id && m.name.toLowerCase() === name.toLowerCase()))
    errors.push({ field: "name", message: "Nama menu sudah dipakai." })
  const kategori = body?.category
  if (!["MINUMAN_REGULER", "MINUMAN_JUMBO", "MINUMAN_VARIAN", "MINUMAN_VARIAN_JUMBO", "JASUKE", "SNACK_MAKANAN", "LAIN_LAIN"].includes(kategori))
    errors.push({ field: "category", message: "Pilih kategori menu yang valid." })
  if (!(Number.isInteger(body?.price) && body.price > 0)) errors.push({ field: "price", message: "Harga harus lebih dari 0." })
  validasi(errors)
  const recipe = Array.isArray(body.recipe) ? body.recipe.map((r: any) => ({ ingredientId: Number(r.ingredientId), quantity: Number(r.quantity) })) : []
  return {
    code: body.code, name, category: kategori, price: body.price, isActive: body.isActive ?? true,
    priceSource: body.priceSource ?? "ASUMSI", recipeSource: body.recipeSource ?? "ASUMSI_RESEP",
    recipe, hargaShopee: body.hargaShopee ?? null, bisaAturGula: body.bisaAturGula ?? false, fotoUrl: body.fotoUrl,
  } satisfies Omit<DbMenuItem, "id">
}
route("POST", "/menu-items", (req, db) => {
  pemilik(req, db)
  const m: DbMenuItem = { id: nextSeq(db, "menuItems"), ...cekMenu(db, req.body) }
  db.menuItems.push(m)
  return menuResult(m)
}, 201)
route("PUT", "/menu-items/:id", (req, db) => {
  pemilik(req, db)
  const i = db.menuItems.findIndex((m) => m.id === intId(req.params.id))
  if (i < 0) throw new MockHttpError(404, "NOT_FOUND", "Menu tidak ditemukan.")
  db.menuItems[i] = { id: db.menuItems[i].id, ...cekMenu(db, req.body, db.menuItems[i].id) }
  return menuResult(db.menuItems[i])
})
route("DELETE", "/menu-items/:id", (req, db) => {
  pemilik(req, db)
  const i = db.menuItems.findIndex((m) => m.id === intId(req.params.id))
  if (i < 0) throw new MockHttpError(404, "NOT_FOUND", "Menu tidak ditemukan.")
  db.menuItems.splice(i, 1)
  return null
}, 204)
route("GET", "/menu-items/:id/recipe", (req, db) => {
  user(req, db)
  const m = menuById(db, intId(req.params.id))
  if (!m) throw new MockHttpError(404, "NOT_FOUND", "Menu tidak ditemukan.")
  return m.recipe.map((r) => {
    const b = bahanById(db, r.ingredientId)
    return {
      ingredientId: r.ingredientId, quantity: r.quantity,
      ingredient: b ? { id: b.id, name: b.name, unit: b.unit, currentStock: b.currentStock } : undefined,
    }
  })
})
route("PUT", "/menu-items/:id/recipe", (req, db) => {
  pemilik(req, db)
  const m = menuById(db, intId(req.params.id))
  if (!m) throw new MockHttpError(404, "NOT_FOUND", "Menu tidak ditemukan.")
  const recipes = Array.isArray(req.body?.recipes) ? req.body.recipes : []
  const errors: { field: string; message: string }[] = []
  recipes.forEach((r: any, i: number) => {
    if (!bahanById(db, Number(r.ingredientId))) errors.push({ field: `recipes.${i}.ingredientId`, message: "Bahan tidak ditemukan." })
    if (!(Number(r.quantity) > 0)) errors.push({ field: `recipes.${i}.quantity`, message: "Jumlah harus lebih dari 0." })
  })
  validasi(errors)
  m.recipe = recipes.map((r: any) => ({ ingredientId: Number(r.ingredientId), quantity: Number(r.quantity) }))
  return m.recipe.map((r) => {
    const b = bahanById(db, r.ingredientId)!
    return { ingredientId: r.ingredientId, quantity: r.quantity, ingredient: { id: b.id, name: b.name, unit: b.unit, currentStock: b.currentStock } }
  })
})

// ---------- bahan & stok ----------
route("GET", "/ingredients", (req, db) => {
  user(req, db)
  if (kosong()) return []
  const status = req.query.get("status")
  return db.ingredients.map(bahanDto).filter((b) => (status ? b.status === status : true))
})
route("GET", "/stock", (req, db) => {
  user(req, db)
  return db.ingredients.map(bahanDto)
})
route("GET", "/stock/low", (req, db) => {
  user(req, db)
  return lowStock(db)
})
function cekBahan(body: any, baru: boolean) {
  const errors: { field: string; message: string }[] = []
  if (!String(body?.name ?? "").trim()) errors.push({ field: "name", message: "Nama bahan wajib diisi." })
  if (!["gram", "ml", "pcs", "porsi"].includes(body?.unit)) errors.push({ field: "unit", message: "Pilih satuan yang valid." })
  if (!(Number(body?.minStock) >= 0)) errors.push({ field: "minStock", message: "Stok minimum tidak boleh negatif." })
  if (!(Number(body?.criticalStock) >= 0)) errors.push({ field: "criticalStock", message: "Stok kritis tidak boleh negatif." })
  if (baru && !(Number(body?.currentStock) >= 0)) errors.push({ field: "currentStock", message: "Stok awal tidak boleh negatif." })
  validasi(errors)
}
route("POST", "/ingredients", (req, db) => {
  pemilik(req, db)
  cekBahan(req.body, true)
  if (db.ingredients.some((b) => b.name.toLowerCase() === String(req.body.name).trim().toLowerCase()))
    validasi([{ field: "name", message: "Nama bahan sudah dipakai." }])
  const id = nextSeq(db, "ingredients")
  const stok = Number(req.body.currentStock)
  const b: DbIngredient = {
    id, code: req.body.code ?? `BHN-${pad(id)}`, name: String(req.body.name).trim(), unit: req.body.unit,
    currentStock: stok, minStock: Number(req.body.minStock), criticalStock: Number(req.body.criticalStock),
    isLow: false, status: "AMAN", defaultOpeningStock: Number(req.body.defaultOpeningStock ?? stok),
  }
  segarkanBahan(b)
  db.ingredients.push(b)
  return bahanDto(b)
}, 201)
route("PUT", "/ingredients/:id", (req, db) => {
  pemilik(req, db)
  cekBahan(req.body, false)
  const b = bahanById(db, intId(req.params.id))
  if (!b) throw new MockHttpError(404, "NOT_FOUND", "Bahan tidak ditemukan.")
  if (db.ingredients.some((x) => x.id !== b.id && x.name.toLowerCase() === String(req.body.name).trim().toLowerCase()))
    validasi([{ field: "name", message: "Nama bahan sudah dipakai." }])
  Object.assign(b, {
    name: String(req.body.name).trim(), unit: req.body.unit, minStock: Number(req.body.minStock), criticalStock: Number(req.body.criticalStock),
  })
  segarkanBahan(b)
  return bahanDto(b)
})
route("DELETE", "/ingredients/:id", (req, db) => {
  pemilik(req, db)
  const i = db.ingredients.findIndex((b) => b.id === intId(req.params.id))
  if (i < 0) throw new MockHttpError(404, "NOT_FOUND", "Bahan tidak ditemukan.")
  db.ingredients.splice(i, 1)
  return null
}, 204)
route("GET", "/ingredients/:id/movements", (req, db) => {
  user(req, db)
  const id = intId(req.params.id)
  const from = req.query.get("date") ?? tgl(parseISO(tgl(new Date())))
  return db.movements
    .filter((m) => m.ingredientId === id && m.createdAt.slice(0, 10) >= from)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    .slice(0, 80)
    .map((m) => ({ ...m }))
})

route("POST", "/stock/incoming", (req, db) => {
  const u = user(req, db)
  const s = butuhShift(db)
  const items: any[] = Array.isArray(req.body?.items) ? req.body.items : []
  const errors: { field: string; message: string }[] = []
  if (!items.length) errors.push({ field: "items", message: "Isi minimal satu bahan." })
  items.forEach((it, i) => {
    if (!bahanById(db, Number(it.ingredientId))) errors.push({ field: `items.${i}.ingredientId`, message: "Pilih bahan." })
    if (!(Number(it.quantity) > 0)) errors.push({ field: `items.${i}.quantity`, message: "Jumlah harus lebih dari 0." })
  })
  validasi(errors)
  const now = new Date().toISOString()
  return items.map((it) => {
    const b = bahanById(db, Number(it.ingredientId))!
    b.currentStock = bulat(b.currentStock + Number(it.quantity))
    segarkanBahan(b)
    const sc = s.stockCounts.find((c) => c.ingredientId === b.id)
    if (sc) { sc.incomingStock = bulat(sc.incomingStock + Number(it.quantity)); refreshStockCounts(db, s) }
    const m = {
      id: nextSeq(db, "movements"), ingredientId: b.id, ingredientName: b.name, type: "INCOMING" as const,
      quantity: Number(it.quantity), orderId: null, shiftId: s.id, note: it.note ? String(it.note) : `Dicatat ${u.name}`,
      createdById: u.id, createdAt: now,
    }
    db.movements.push(m)
    return { ...m }
  })
}, 201)

route("GET", "/stock/movements", (req, db) => {
  user(req, db)
  const ingredientId = req.query.get("ingredientId")
  const date = req.query.get("date")
  const type = req.query.get("type")
  const rows = db.movements
    .filter((m) => {
      if (ingredientId && m.ingredientId !== Number(ingredientId)) return false
      if (date && m.createdAt.slice(0, 10) !== date) return false
      if (type && m.type !== type) return false
      return true
    })
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    .map((m) => ({ ...m }))
  return { items: rows, pagination: { page: 1, limit: rows.length, total: rows.length } }
})

route("GET", "/stock/daily", (req, db) => {
  user(req, db)
  const date = req.query.get("date") ?? tgl(new Date())
  const ids = new Set(db.shifts.filter((s) => s.date === date).map((s) => s.id))
  const shiftsHari = db.shifts.filter((s) => s.date === date).sort((a, b) => a.shiftNumber - b.shiftNumber)
  const awalHari = new Map<number, number>()
  for (const s of shiftsHari) for (const c of s.stockCounts) if (!awalHari.has(c.ingredientId)) awalHari.set(c.ingredientId, c.openingStock)
  const items = db.ingredients.map((b) => {
    const gerak = db.movements.filter((m) => m.shiftId != null && ids.has(m.shiftId) && m.ingredientId === b.id)
    const incoming = bulat(gerak.filter((m) => m.type === "INCOMING").reduce((a, m) => a + m.quantity, 0))
    const used = bulat(gerak.filter((m) => m.type === "SALE").reduce((a, m) => a + Math.abs(m.quantity), 0))
    const opening = awalHari.get(b.id) ?? b.currentStock
    const expected = bulat(opening + incoming - used)
    return {
      ingredientId: b.id, code: b.code, name: b.name, unit: b.unit,
      openingStock: opening, incomingStock: incoming, usedStock: used,
      expectedStock: expected, physicalStock: b.currentStock, difference: 0,
    }
  })
  return { date, shiftsCount: shiftsHari.length, items }
})

route("GET", "/stock/risk", (req, db) => {
  user(req, db)
  aiGagal()
  return db.ingredients.map((b) => {
    const rasio = b.currentStock / Math.max(b.minStock, 0.0001)
    return {
      ingredientId: b.id, ingredientCode: b.code, ingredientName: b.name, currentStock: b.currentStock,
      riskLevel: jenisRisiko(rasio), probability: bulat(Math.min(1, 1 / (rasio + 0.001)), 2), modelVersion: "risk-v1",
    }
  })
})

// ---------- shift ----------
route("GET", "/shifts", (req, db) => {
  user(req, db)
  const date = req.query.get("date")
  const status = req.query.get("status")
  return db.shifts
    .filter((s) => (date ? s.date === date : true))
    .filter((s) => (status ? s.status === status : true))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.shiftNumber - b.shiftNumber))
    .map((s) => shiftDto(db, s, false))
})
route("GET", "/shifts/current", (req, db) => {
  user(req, db)
  const s = shiftAktif(db)
  return s ? shiftDto(db, s) : null
})
route("POST", "/shifts/open", (req, db) => {
  const u = user(req, db)
  const aktif = shiftAktif(db)
  if (aktif) throw new MockHttpError(409, "SHIFT_STILL_OPEN", `Shift ${aktif.shiftNumber} yang dibuka ${aktif.openedByName} belum ditutup.`)
  const shiftNumber = Number(req.body?.shiftNumber)
  if (![1, 2, 3].includes(shiftNumber)) validasi([{ field: "shiftNumber", message: "Pilih shift 1, 2, atau 3." }])
  const tanggal = tgl(new Date())
  const sama = db.shifts.filter((s) => s.date === tanggal)
  if (sama.some((s) => s.shiftNumber === shiftNumber))
    throw new MockHttpError(409, "SHIFT_EXISTS", `Shift ${shiftNumber} untuk tanggal ini sudah pernah dibuka.`)
  const maks = sama.reduce((a, s) => Math.max(a, s.shiftNumber), 0)
  if (shiftNumber !== maks + 1)
    validasi([{ field: "shiftNumber", message: `Shift berikutnya harus ${maks + 1}.` }])
  const id = nextSeq(db, "shifts")
  const s: DbShift = {
    id, date: tanggal, shiftNumber: shiftNumber as 1 | 2 | 3, status: "OPEN",
    openedById: u.id, openedByName: u.name, openedAt: new Date().toISOString(),
    closedAt: null, totalRevenue: 0, totalOrders: 0, stockCounts: [],
  }
  s.stockCounts = db.ingredients.map((b) => ({
    id: nextSeq(db, "shiftStockCounts"), shiftId: id, ingredientId: b.id, ingredientName: b.name, unit: b.unit,
    openingStock: b.currentStock, incomingStock: 0, usedStock: 0, expectedStock: b.currentStock,
    physicalStock: undefined, difference: undefined,
  }))
  db.shifts.push(s)
  return shiftDto(db, s)
}, 201)
route("GET", "/shifts/:id", (req, db) => {
  user(req, db)
  const s = db.shifts.find((x) => x.id === intId(req.params.id))
  if (!s) throw new MockHttpError(404, "NOT_FOUND", "Shift tidak ditemukan.")
  refreshStockCounts(db, s)
  return shiftDto(db, s)
})
route("POST", "/shifts/:id/close", (req, db) => {
  user(req, db)
  const s = db.shifts.find((x) => x.id === intId(req.params.id))
  if (!s) throw new MockHttpError(404, "NOT_FOUND", "Shift tidak ditemukan.")
  if (s.status === "CLOSED") throw new MockHttpError(409, "SHIFT_ALREADY_CLOSED", "Shift ini sudah ditutup.")
  const counts: any[] = Array.isArray(req.body?.counts) ? req.body.counts : []
  const aktif = db.ingredients
  const errors: { field: string; message: string }[] = []
  refreshStockCounts(db, s)
  aktif.forEach((b, i) => {
    const c = counts.find((x) => Number(x.ingredientId) === b.id)
    if (!c || c.physicalStock === null || c.physicalStock === undefined || c.physicalStock === "" || !(Number(c.physicalStock) >= 0))
      errors.push({ field: `counts.${i}.physicalStock`, message: `Isi stok fisik ${b.name}.` })
  })
  validasi(errors)
  const now = new Date().toISOString()
  for (const b of aktif) {
    const c = counts.find((x) => Number(x.ingredientId) === b.id)!
    const fisik = Number(c.physicalStock)
    const sc = s.stockCounts.find((x) => x.ingredientId === b.id)!
    const sistem = sc.expectedStock
    const selisih = bulat(fisik - sistem)
    sc.physicalStock = fisik
    sc.difference = selisih
    if (selisih !== 0) {
      db.movements.push({
        id: nextSeq(db, "movements"), ingredientId: b.id, ingredientName: b.name, type: "ADJUSTMENT",
        quantity: selisih, orderId: null, shiftId: s.id, note: `Tutup shift ${s.shiftNumber}`,
        createdById: db.users.find((u) => u.id === Number(req.token?.replace("mock.", "")))?.id ?? null, createdAt: now,
      })
    }
    b.currentStock = fisik
    segarkanBahan(b)
  }
  s.status = "CLOSED"
  s.closedAt = now
  const omzet = hitungOmzetShift(db, s)
  s.totalRevenue = omzet.omzet
  s.totalOrders = omzet.jumlah
  refreshStockCounts(db, s)
  const out = { shift: shiftDto(db, s), lowStock: lowStock(db) }
  // shift malam: buat log rekap harian? di sini cukup kembalikan shift + lowStock.
  return out
})

// ---------- pesanan ----------
route("POST", "/orders", (req, db) => {
  const u = user(req, db)
  const s = butuhShift(db)
  const channel = req.body?.channel
  const paymentMethod = req.body?.paymentMethod
  const items: any[] = Array.isArray(req.body?.items) ? req.body.items : []
  const errors: { field: string; message: string }[] = []
  if (!["STORE", "SHOPEE_FOOD"].includes(channel)) errors.push({ field: "channel", message: "Pilih kanal penjualan." })
  if (!["CASH", "QRIS"].includes(paymentMethod)) errors.push({ field: "paymentMethod", message: "Pilih metode pembayaran." })
  if (!items.length) errors.push({ field: "items", message: "Keranjang masih kosong." })
  items.forEach((it, i) => {
    const m = menuById(db, Number(it.menuItemId))
    if (!m || !m.isActive) errors.push({ field: `items.${i}.menuItemId`, message: "Menu tidak tersedia." })
    if (!(Number.isInteger(it.quantity) && it.quantity >= 1)) errors.push({ field: `items.${i}.quantity`, message: "Jumlah minimal 1." })
  })
  validasi(errors)

  // kebutuhan bahan
  const butuh: Record<number, number> = {}
  for (const it of items) {
    const m = menuById(db, Number(it.menuItemId))!
    for (const r of m.recipe) butuh[r.ingredientId] = (butuh[r.ingredientId] ?? 0) + r.quantity * it.quantity
  }
  const kurang = Object.entries(butuh).filter(([id, n]) => (bahanById(db, Number(id))?.currentStock ?? 0) < n - 1e-9)
  if (kurang.length) {
    const nama = kurang.map(([id]) => bahanById(db, Number(id))!.name)
    throw new MockHttpError(409, "STOCK_INSUFFICIENT", `Stok ${nama.join(", ")} tidak cukup.`, { data: { bahan: nama } })
  }

  const now = new Date().toISOString()
  const orderId = nextSeq(db, "orders")
  const detail = items.map((it) => {
    const m = menuById(db, Number(it.menuItemId))!
    const harga = channel === "SHOPEE_FOOD" ? (m.hargaShopee ?? m.price) : m.price
    return {
      id: nextSeq(db, "orderItems"), menuItemId: m.id, menuName: m.name, quantity: Number(it.quantity),
      unitPrice: harga, subtotal: harga * Number(it.quantity),
    }
  })
  const totalAmount = detail.reduce((a, d) => a + d.subtotal, 0)
  const order: DbOrder = {
    id: orderId, shiftId: s.id, createdById: u.id, createdByName: u.name, channel, paymentMethod,
    status: "COMPLETED", totalAmount, cancelledAt: null, createdAt: now, items: detail,
  }
  db.orders.push(order)
  for (const [id, n] of Object.entries(butuh)) {
    const b = bahanById(db, Number(id))!
    const pakai = bulat(Number(n))
    b.currentStock = bulat(b.currentStock - pakai)
    segarkanBahan(b)
    const sc = s.stockCounts.find((c) => c.ingredientId === b.id)
    if (sc) sc.usedStock = bulat(sc.usedStock + pakai)
    db.movements.push({
      id: nextSeq(db, "movements"), ingredientId: b.id, ingredientName: b.name, type: "SALE", quantity: -pakai,
      orderId, shiftId: s.id, note: `Penjualan ${orderId}`, createdById: u.id, createdAt: now,
    })
  }
  refreshStockCounts(db, s)
  s.totalRevenue += totalAmount
  s.totalOrders += 1
  return { order: orderDto(order), lowStock: lowStock(db) }
}, 201)

route("GET", "/orders", (req, db) => {
  user(req, db)
  if (kosong()) return { items: [], pagination: { page: 1, limit: 20, total: 0 } }
  const date = req.query.get("date")
  const shiftId = req.query.get("shiftId")
  const channel = req.query.get("channel")
  const paymentMethod = req.query.get("paymentMethod")
  let list = db.orders
  if (date) { const ids = new Set(db.shifts.filter((s) => s.date === date).map((s) => s.id)); list = list.filter((o) => ids.has(o.shiftId)) }
  if (shiftId) list = list.filter((o) => o.shiftId === Number(shiftId))
  if (channel) list = list.filter((o) => o.channel === channel)
  if (paymentMethod) list = list.filter((o) => o.paymentMethod === paymentMethod)
  list = [...list].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
  const page = Math.max(1, Number(req.query.get("page") ?? 1))
  const limit = Math.min(100, Math.max(1, Number(req.query.get("limit") ?? 20)))
  return {
    items: list.slice((page - 1) * limit, page * limit).map(orderDto),
    pagination: { page, limit, total: list.length },
  }
})
route("GET", "/orders/:id", (req, db) => {
  user(req, db)
  const o = db.orders.find((x) => x.id === intId(req.params.id))
  if (!o) throw new MockHttpError(404, "NOT_FOUND", "Pesanan tidak ditemukan.")
  return orderDto(o)
})
route("POST", "/orders/:id/cancel", (req, db) => {
  const u = user(req, db)
  const o = db.orders.find((x) => x.id === intId(req.params.id))
  if (!o) throw new MockHttpError(404, "NOT_FOUND", "Pesanan tidak ditemukan.")
  if (o.status === "CANCELLED") throw new MockHttpError(409, "CONFLICT", "Pesanan sudah dibatalkan.")
  const shift = db.shifts.find((s) => s.id === o.shiftId)
  if (shift && shift.status === "CLOSED") throw new MockHttpError(409, "CONFLICT", "Shift pesanan sudah ditutup.")
  if (u.role !== "OWNER" && u.id !== o.createdById) throw new MockHttpError(403, "FORBIDDEN", "Hanya pemilik atau pembuat pesanan yang dapat membatalkan pesanan.")
  const reason = String(req.body?.reason ?? "").trim()
  if (!reason || reason.length < 1 || reason.length > 500) validasi([{ field: "reason", message: "Alasan wajib diisi dan maksimal 500 karakter." }])
  const now = new Date().toISOString()
  const saleMovements = db.movements.filter((m) => m.orderId === o.id && m.type === "SALE")
  for (const m of saleMovements) {
    const b = bahanById(db, m.ingredientId)
    if (!b) continue
    const qty = Math.abs(m.quantity)
    b.currentStock = bulat(b.currentStock + qty)
    segarkanBahan(b)
    const sc = shift?.stockCounts.find((c) => c.ingredientId === b.id)
    if (sc) sc.usedStock = bulat(sc.usedStock - qty)
    db.movements.push({
      id: nextSeq(db, "movements"), ingredientId: b.id, ingredientName: b.name, type: "ADJUSTMENT", quantity: qty,
      orderId: o.id, shiftId: o.shiftId, note: `Batal pesanan ${o.id}`, createdById: u.id, createdAt: now,
    })
  }
  o.status = "CANCELLED"
  o.cancelledAt = now
  o.cancelledById = u.id
  o.cancelReason = reason
  if (shift) { refreshStockCounts(db, shift); shift.totalRevenue = hitungOmzetShift(db, shift).omzet; shift.totalOrders = hitungOmzetShift(db, shift).jumlah }
  return orderDto(o)
})

// ---------- rekap ----------
route("GET", "/recaps", (req, db) => {
  user(req, db)
  if (kosong()) return []
  const end = req.query.get("endDate") ?? tgl(new Date())
  const start = req.query.get("startDate") ?? tgl(subDays(parseISO(end), 29))
  const tanggalSet = [...new Set(db.shifts.map((s) => s.date))].filter((t) => t >= start && t <= end).sort().reverse()
  return tanggalSet.map((t, i) => ({ id: i + 1, date: t, ...rekapHarian(db, t) }))
})
route("GET", "/recaps/:date", (req, db) => {
  user(req, db)
  const tanggal = req.params.date
  const ada = db.shifts.some((s) => s.date === tanggal)
  if (!ada || kosong()) throw new MockHttpError(404, "NOT_FOUND", "Belum ada data untuk tanggal ini.")
  const id = db.shifts.filter((s) => s.date === tanggal).reduce((a, s) => Math.min(a, s.id), Infinity)
  return { id: Number.isFinite(id) ? id : 1, date: tanggal, ...rekapHarian(db, tanggal) }
})

// ---------- perkiraan ----------
const METRIK_MODEL = [
  { name: "Moving average 7 hari", mae: 41.8, rmse: 55.2, features: ["lag"], type: "BASELINE" as const },
  { name: "Regresi Ridge", mae: 29.4, rmse: 38.9, features: ["lag", "day_of_week"], type: "MODEL" as const },
  { name: "Random Forest", mae: 31.1, rmse: 40.6, features: ["lag", "day_of_week", "channel"], type: "MODEL" as const },
]
function catatForecast(db: Db, u: { id: number }, targetDate: string, predictions: { ingredientName: string }[], modelVersion: string, latencyMs: number) {
  const ringkas = predictions.map((p) => `${p.ingredientName}`).slice(0, 4).join(", ")
  db.logs.push({
    id: nextSeq(db, "logs"), type: "FORECAST", sessionId: null, userId: u.id,
    question: `Perkiraan kebutuhan bahan ${targetDate}`, answer: `Perkiraan untuk ${ringkas}`, intent: "forecast", refused: false,
    sources: [{ type: "MODEL", title: modelVersion }], provider: "GEMINI", modelVersion, latencyMs, createdAt: new Date().toISOString(),
  })
}
route("POST", "/forecast", (req, db) => {
  const u = user(req, db)
  aiGagal()
  const targetDate = req.body?.targetDate ? String(req.body.targetDate).slice(0, 10) : tgl(new Date(Date.now() + 86400_000))
  const untuk = parseISO(targetDate)
  const latencyMs = 500 + Math.floor(Math.random() * 500)
  const predictions = db.ingredients.map((b) => {
    const k = bulat(perkiraanBesok(db, b.id, untuk), b.unit === "gram" || b.unit === "ml" ? 0 : 2)
    return {
      ingredientId: b.id, ingredientCode: b.code, ingredientName: b.name, unit: b.unit,
      predictedQty: k, currentStock: b.currentStock, minStock: b.minStock,
      recommendedRestock: bulat(Math.max(0, k - b.currentStock), 2),
    }
  })
  catatForecast(db, u, targetDate, predictions, "ridge_lag_dow v1", latencyMs)
  return {
    targetDate, warnings: [], modelVersion: "v1", selectedModel: "Regresi Ridge",
    metrics: METRIK_MODEL[1], modelComparison: METRIK_MODEL, predictions,
  }
})
route("GET", "/forecast/history", (req, db) => {
  user(req, db)
  const limit = Math.min(100, Math.max(1, Number(req.query.get("limit") ?? 50)))
  return db.logs.filter((l) => l.type === "FORECAST").sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).slice(0, limit).map((l) => ({ ...l }))
})
route("GET", "/forecast/metrics", (req, db) => {
  // Mock-only: backend tidak punya endpoint ini. Dipakai halaman DSB untuk menampilkan perbandingan model.
  user(req, db)
  aiGagal()
  return {
    model: METRIK_MODEL,
    dampakFitur: [
      { fitur: "lag", maeTanpa: 38.7, maeDengan: 29.4, rmseTanpa: 50.1, rmseDengan: 38.9 },
      { fitur: "hari_dalam_minggu", maeTanpa: 33.9, maeDengan: 29.4, rmseTanpa: 44.8, rmseDengan: 38.9 },
      { fitur: "kanal", maeTanpa: 29.8, maeDengan: 29.4, rmseTanpa: 39.5, rmseDengan: 38.9 },
    ],
  }
})

// ---------- chat ----------
route("GET", "/chat/history", (req, db) => {
  user(req, db)
  const sessionId = req.query.get("sessionId")
  const limit = Math.min(200, Math.max(1, Number(req.query.get("limit") ?? 50)))
  const logs = db.logs
    .filter((l) => l.type === "CHAT" && (!sessionId || l.sessionId === sessionId))
    .sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))
  return logs.slice(-limit).map((l) => ({ ...l }))
})
route("POST", "/chat", (req, db) => {
  const u = user(req, db)
  aiGagal()
  const message = String(req.body?.message ?? "").trim()
  if (!message) validasi([{ field: "message", message: "Tulis pertanyaan terlebih dahulu." }])
  if (message.length > 500) validasi([{ field: "message", message: "Pertanyaan maksimal 500 karakter." }])
  const sessionId = String(req.body?.sessionId || `sesi-${nextSeq(db, "chatSessions")}`)
  const now = new Date()
  const latencyMs = 640 + Math.floor(Math.random() * 600)
  const provider = scenario() === "gemini-down" ? "OLLAMA" : "GEMINI"
  const j = jawab(db, message)
  db.logs.push({
    id: nextSeq(db, "logs"), type: "CHAT", sessionId, userId: u.id, question: message, answer: null,
    intent: null, refused: false, sources: [], provider: null, modelVersion: null, latencyMs: null, createdAt: now.toISOString(),
  })
  db.logs.push({
    id: nextSeq(db, "logs"), type: "CHAT", sessionId, userId: u.id, question: null, answer: j.answer,
    intent: j.intent, refused: j.refused, sources: j.sources, provider, modelVersion: provider === "OLLAMA" ? "llama3" : "gemini-1.5",
    latencyMs, createdAt: new Date(now.getTime() + 900).toISOString(),
  })
  return { sessionId, answer: j.answer, intent: j.intent, refused: j.refused, sources: j.sources, provider, latencyMs }
})

// ---------- config (mock-only lama) ----------
route("GET", "/config", (req, db) => {
  user(req, db)
  const c: DbConfig = db.config
  return { stockRiskModel: c.stockRiskModel, ollamaFallback: c.ollamaFallback, dashboardEmbed: c.dashboardEmbed, dashboardUrl: c.dashboardUrl }
})

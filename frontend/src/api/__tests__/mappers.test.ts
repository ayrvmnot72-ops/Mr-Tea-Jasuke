import { describe, expect, it } from "vitest"
import {
  mapBahan,
  mapChat,
  mapChatHistory,
  mapMenu,
  mapMutasi,
  mapPengguna,
  mapPerkiraan,
  mapPesanan,
  mapRekapHarian,
  mapRekapShift,
  mapShift,
} from "../mappers"

describe("OpenAPI boundary mappers", () => {
  it("maps user correctly", () => {
    const raw = { id: 1, name: "Owner Name", username: "owner", role: "OWNER" }
    expect(mapPengguna(raw)).toEqual({
      id: "1",
      nama: "Owner Name",
      username: "owner",
      peran: "pemilik",
    })
  })

  it("maps ingredient correctly", () => {
    const raw = {
      id: 2,
      name: "Gula",
      unit: "kg",
      currentStock: 10,
      minStock: 2,
    }
    expect(mapBahan(raw)).toMatchObject({
      id: "2",
      nama: "Gula",
      satuan: "kg",
      stokSaatIni: 10,
      stokMinimum: 2,
      status: "aman",
    })
  })

  it("maps menu item correctly", () => {
    const raw = {
      id: 5,
      name: "Jasuke Manis",
      category: "MAKANAN",
      price: 8000,
      isActive: true,
      isAssumed: true,
    }
    expect(mapMenu(raw)).toMatchObject({
      id: "5",
      nama: "Jasuke Manis",
      kategori: "jasuke",
      harga: { toko: 8000, shopee_food: null },
      sumberTakaran: "asumsi",
    })
  })

  it("maps stock movement correctly", () => {
    const raw = {
      id: 11,
      ingredientId: 2,
      type: "INCOMING",
      quantity: 5,
      createdAt: "2026-11-20T00:00:00.000Z",
    }
    expect(mapMutasi(raw)).toMatchObject({
      id: "11",
      bahanId: "2",
      jenis: "masuk",
      jumlah: 5,
    })
  })

  it("maps shift correctly", () => {
    const raw = {
      id: 7,
      date: "2026-11-22",
      shiftNumber: 1,
      status: "OPEN",
      openedById: 2,
      openedAt: "2026-11-22T08:00:00.000Z",
    }
    expect(mapShift(raw)).toMatchObject({
      id: "7",
      nama: "pagi",
      status: "aktif",
    })
  })

  it("maps daily recap correctly", () => {
    const raw = {
      date: "2026-11-22",
      totalRevenue: 100000,
      totalOrders: 10,
      revenueByChannel: { STORE: 70000, SHOPEE_FOOD: 30000 },
      topMenu: [{ menuItemId: 1, name: "Teh Ori (A)", totalQty: 5, totalRevenue: 15000 }],
      totalStockDifference: -5,
    }
    expect(mapRekapHarian(raw)).toMatchObject({
      tanggal: "2026-11-22",
      omzet: 100000,
      jumlahPesanan: 10,
      omzetPerKanal: { toko: 70000, shopee_food: 30000 },
      menuTerjual: [{ menuId: "1", namaMenu: "Teh Ori (A)", jumlah: 5, omzet: 15000 }],
    })
  })

  it("maps forecast result correctly", () => {
    const raw = {
      targetDate: "2026-11-23",
      modelVersion: "v1",
      predictions: [
        {
          ingredientId: 1,
          ingredientName: "Teh",
          unit: "gram",
          predictedQty: 250,
          currentStock: 100,
          recommendedRestock: 150,
        },
      ],
    }
    expect(mapPerkiraan(raw).items[0]).toMatchObject({
      bahanId: "1",
      namaBahan: "Teh",
      perkiraanKebutuhan: 250,
      saranBeli: 150,
    })
  })

  it("maps chat response correctly", () => {
    const raw = {
      sessionId: "s1",
      answer: "Halo",
      intent: "CEK_STOK",
      sources: ["Dokumen"],
    }
    expect(mapChat(raw)).toMatchObject({
      sesiId: "s1",
      isi: "Halo",
      intent: "CEK_STOK",
      sumber: [{ judul: "Dokumen" }],
    })
  })

  it("maps order correctly", () => {
    const raw = {
      id: 10,
      shiftId: 2,
      createdById: 3,
      channel: "STORE",
      totalAmount: 16000,
      items: [
        { id: 1, orderId: 10, menuItemId: 1, menuName: "Teh Ori (A)", quantity: 2, unitPrice: 3000, subtotal: 6000 },
        { id: 2, orderId: 10, menuItemId: 2, menuName: "Jasuke Manis", quantity: 1, unitPrice: 10000, subtotal: 10000 },
      ],
    }
    expect(mapPesanan(raw)).toMatchObject({
      id: "10",
      nomor: "10",
      shiftId: "2",
      kanal: "toko",
      items: [
        { menuId: "1", namaMenu: "Teh Ori (A)", jumlah: 2, hargaSatuan: 3000, subtotal: 6000 },
        { menuId: "2", namaMenu: "Jasuke Manis", jumlah: 1, hargaSatuan: 10000, subtotal: 10000 },
      ],
      total: 16000,
      dibuatOleh: { id: "3", nama: "3" },
    })
  })

  it("maps chat history to user question then assistant answer", () => {
    const raw = {
      id: 42,
      sessionId: "sess-1",
      question: "Stok teh berapa?",
      answer: "Sisa stok teh 2000 gram.",
      intent: "CEK_STOK",
      sources: ["Database Stok Real-Time"],
      createdAt: "2026-11-22T10:00:00.000Z",
    }
    const [userMsg, assistantMsg] = mapChatHistory(raw)
    expect(userMsg).toMatchObject({
      sesiId: "sess-1",
      peran: "pengguna",
      isi: "Stok teh berapa?",
      waktu: "2026-11-22T10:00:00.000Z",
    })
    expect(assistantMsg).toMatchObject({
      sesiId: "sess-1",
      peran: "asisten",
      isi: "Sisa stok teh 2000 gram.",
      intent: "CEK_STOK",
      sumber: [{ judul: "Database Stok Real-Time" }],
    })
  })

  it("maps shift recap stockCounts to RekapShift.stok", () => {
    const raw = {
      id: 5,
      date: "2026-11-22",
      shiftNumber: 1,
      status: "CLOSED",
      openedById: 2,
      openedAt: "2026-11-22T08:00:00.000Z",
      closedAt: "2026-11-22T16:00:00.000Z",
      totalRevenue: 145000,
      totalOrders: 18,
      stockCounts: [
        {
          id: 1,
          shiftId: 5,
          ingredientId: 3,
          ingredientName: "Cup M",
          unit: "pcs",
          openingStock: 200,
          incomingStock: 50,
          usedStock: 40,
          expectedStock: 210,
          physicalStock: 208,
          difference: -2,
        },
      ],
    }
    const rekap = mapRekapShift(raw)
    expect(rekap.stok).toHaveLength(1)
    expect(rekap.stok[0]).toMatchObject({
      bahanId: "3",
      namaBahan: "Cup M",
      satuan: "pcs",
      presisi: 2,
      awal: 200,
      masuk: 50,
      terpakai: 40,
      tercatat: 210,
      fisik: 208,
      selisih: -2,
    })
  })
})

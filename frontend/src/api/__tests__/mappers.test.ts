import { describe, expect, it } from "vitest"
import {
  mapBahan,
  mapChat,
  mapMenu,
  mapMutasi,
  mapPengguna,
  mapPerkiraan,
  mapRekapHarian,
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
    }
    expect(mapRekapHarian(raw)).toMatchObject({
      tanggal: "2026-11-22",
      omzet: 100000,
      jumlahPesanan: 10,
      omzetPerKanal: { toko: 70000, shopee_food: 30000 },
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
})

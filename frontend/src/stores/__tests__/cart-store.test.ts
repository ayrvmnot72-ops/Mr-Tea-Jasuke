import { beforeEach, describe, expect, it } from "vitest"
import { useCart } from "@/stores/cart-store"

describe("keranjang PoS", () => {
  beforeEach(() => useCart.getState().kosongkan())

  it("menambah item dan menaikkan jumlah tanpa melewati 99", () => {
    useCart.getState().tambah("a")
    expect(useCart.getState().items).toEqual([{ menuId: "a", jumlah: 1 }])
    useCart.getState().tambah("a")
    expect(useCart.getState().items[0].jumlah).toBe(2)
    useCart.getState().setJumlah("a", 500)
    expect(useCart.getState().items[0].jumlah).toBe(99)
  })

  it("setJumlah tidak pernah di bawah 1", () => {
    useCart.getState().tambah("a")
    useCart.getState().setJumlah("a", 0)
    expect(useCart.getState().items[0].jumlah).toBe(1)
  })

  it("menghapus item dan mengganti kanal atau metode pembayaran", () => {
    useCart.getState().tambah("a")
    useCart.getState().tambah("b")
    useCart.getState().hapus("a")
    expect(useCart.getState().items.map((i) => i.menuId)).toEqual(["b"])
    useCart.getState().setKanal("shopee_food")
    expect(useCart.getState().kanal).toBe("shopee_food")
    useCart.getState().setMetodePembayaran("qris")
    expect(useCart.getState().metodePembayaran).toBe("qris")
  })

  it("kosongkan mengembalikan kanal dan metode ke nilai awal", () => {
    useCart.getState().tambah("a")
    useCart.getState().setKanal("shopee_food")
    useCart.getState().setMetodePembayaran("qris")
    useCart.getState().kosongkan()
    expect(useCart.getState().items).toEqual([])
    expect(useCart.getState().kanal).toBe("toko")
    expect(useCart.getState().metodePembayaran).toBe("tunai")
  })
})

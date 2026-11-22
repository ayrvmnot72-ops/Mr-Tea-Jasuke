import { beforeEach, describe, expect, it, vi } from "vitest"
import { bodyPesanan } from "@/api/operations"
import { http } from "@/lib/axios"
import { useAuth } from "@/stores/auth-store"

describe("session token tidak dipersist (AUTH)", () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    useAuth.getState().keluar()
  })

  it("token hanya di memori, tidak ke localStorage/sessionStorage", () => {
    useAuth.getState().masuk("jwt-rahasia", { id: "1", nama: "U", username: "u", peran: "karyawan" })
    expect(useAuth.getState().token).toBe("jwt-rahasia")
    expect(localStorage.length).toBe(0)
    expect(sessionStorage.length).toBe(0)
    expect(JSON.stringify(localStorage)).not.toContain("jwt-rahasia")
  })

  it("menambah Bearer saat sesi aktif lalu logout menghapusnya", () => {
    const handlers = http.interceptors.request.handlers ?? []
    expect(handlers.length).toBeGreaterThan(0)
    const fulfilled = handlers[0].fulfilled!
    const setAktif = vi.fn()
    fulfilled({ headers: { set: setAktif } } as never)
    expect(setAktif).not.toHaveBeenCalled()

    useAuth.getState().masuk("jwt-rahasia", { id: "1", nama: "U", username: "u", peran: "karyawan" })
    const set1 = vi.fn()
    fulfilled({ headers: { set: set1 } } as never)
    expect(set1).toHaveBeenCalledWith("Authorization", "Bearer jwt-rahasia")

    useAuth.getState().keluar()
    const set2 = vi.fn()
    fulfilled({ headers: { set: set2 } } as never)
    expect(set2).not.toHaveBeenCalled()
  })
})

describe("body POST /orders menyertakan clientRequestId (POS-06)", () => {
  it("memetakan kanal, item, dan clientRequestId apa adanya", () => {
    const body = bodyPesanan({
      clientRequestId: "req-1",
      kanal: "shopee_food",
      items: [{ menuId: "3", jumlah: 2 }],
    })
    expect(body).toEqual({
      clientRequestId: "req-1",
      channel: "SHOPEE_FOOD",
      items: [{ menuItemId: 3, quantity: 2 }],
    })
  })

  it("kanal toko menjadi STORE dan ID sama untuk isi yang sama", () => {
    const input = { clientRequestId: "req-2", kanal: "toko" as const, items: [{ menuId: "5", jumlah: 1 }] }
    expect(bodyPesanan(input)).toEqual(bodyPesanan(input))
    expect(bodyPesanan(input).channel).toBe("STORE")
  })
})

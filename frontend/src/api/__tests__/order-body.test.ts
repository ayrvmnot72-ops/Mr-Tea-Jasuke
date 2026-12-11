import { beforeEach, describe, expect, it, vi } from "vitest"
import { http } from "@/lib/axios"
import { useAuth } from "@/stores/auth-store"

describe("token sesi disimpan di sessionStorage (AUTH)", () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    useAuth.getState().keluar()
  })

  it("token tidak masuk ke localStorage", () => {
    useAuth.getState().masuk("jwt-rahasia", { id: "u-1", nama: "U", username: "u", peran: "karyawan" })
    expect(useAuth.getState().token).toBe("jwt-rahasia")
    expect(localStorage.length).toBe(0)
    expect(JSON.stringify(localStorage)).not.toContain("jwt-rahasia")
  })

  it("token bertahan di sessionStorage untuk refresh tab yang sama", () => {
    useAuth.getState().masuk("jwt-rahasia", { id: "u-1", nama: "U", username: "u", peran: "karyawan" })
    expect(sessionStorage.getItem("mrtea-auth")).toContain("jwt-rahasia")
  })

  it("keluar membersihkan token dari state", () => {
    useAuth.getState().masuk("jwt-rahasia", { id: "u-1", nama: "U", username: "u", peran: "karyawan" })
    useAuth.getState().keluar()
    expect(useAuth.getState().token).toBeNull()
    expect(useAuth.getState().pengguna).toBeNull()
  })
})

describe("request interceptor menambah Bearer saat sesi aktif (AUTH)", () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    useAuth.getState().keluar()
  })

  it("menambah Authorization hanya saat token ada", () => {
    const handlers = http.interceptors.request.handlers ?? []
    expect(handlers.length).toBeGreaterThan(0)
    const fulfilled = handlers[0].fulfilled!
    const setAktif = vi.fn()
    fulfilled({ headers: { set: setAktif } } as never)
    expect(setAktif).not.toHaveBeenCalled()

    useAuth.getState().masuk("jwt-rahasia", { id: "u-1", nama: "U", username: "u", peran: "karyawan" })
    const set1 = vi.fn()
    fulfilled({ headers: { set: set1 } } as never)
    expect(set1).toHaveBeenCalledWith("Authorization", "Bearer jwt-rahasia")

    useAuth.getState().keluar()
    const set2 = vi.fn()
    fulfilled({ headers: { set: set2 } } as never)
    expect(set2).not.toHaveBeenCalled()
  })
})

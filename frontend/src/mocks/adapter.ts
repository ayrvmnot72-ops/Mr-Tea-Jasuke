import { AxiosError, AxiosHeaders, type AxiosAdapter, type AxiosResponse, type InternalAxiosRequestConfig } from "axios"
import { MockHttpError, runWithStatus } from "./handlers"
import { ambilJedaLambat } from "./scenario"

const tunda = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * Adapter Axios untuk mode mock. Dipilih ketimbang service worker agar mock tetap jalan
 * di preview statis mana pun tanpa berkas mockServiceWorker.js.
 *
 * Handler mengembalikan payload data mentah (data payload) + status. Adapter ini:
 *  - memotong prefix /api/v1
 *  - menangkap :id sebagai integer (\d+)
 *  - membungkus respons sukses ke amplop { success, message, data, errors: null }
 *  - membungkus error MockHttpError ke amplop { success: false, message, code, errors }
 *  - interceptor axios (src/lib/axios.ts) selanjutnya me-strip amplop sehingga komponen
 *    menerima `data` saja, seperti backend nyata.
 */
export const mockAdapter: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
  const base = (config.baseURL ?? "").replace(/\/$/, "")
  const url = new URL((config.url ?? "").startsWith("http") ? config.url! : `${base}${config.url}`, "http://mock.local")
  const path = url.pathname.replace(/^\/api\/v1/, "") || "/"
  const query = new URLSearchParams(url.search)
  for (const [k, v] of Object.entries(config.params ?? {})) if (v !== undefined && v !== null && v !== "") query.set(k, String(v))
  const body = typeof config.data === "string" && config.data ? JSON.parse(config.data) : config.data
  const auth = AxiosHeaders.from(config.headers).get("Authorization")
  const token = typeof auth === "string" ? auth.replace(/^Bearer\s+/, "") : null
  const method = (config.method ?? "get").toUpperCase()

  const jeda = ambilJedaLambat() || 180 + Math.random() * 320 + (path.startsWith("/chat") && method === "POST" ? 700 : 0)
  if (config.timeout && jeda > config.timeout) {
    await tunda(config.timeout)
    throw new AxiosError(`timeout of ${config.timeout}ms exceeded`, AxiosError.ECONNABORTED, config, {})
  }
  await tunda(jeda)

  const respon = (status: number, data: unknown): AxiosResponse => ({
    data, status, statusText: String(status), headers: {}, config, request: {},
  })

  try {
    const { status, data } = runWithStatus({ method, path, params: {}, query, body, token })
    const pesan = status === 204 ? "OK" : status === 201 ? "Dibuat" : "OK"
    return respon(status, { success: true, message: pesan, data, errors: null })
  } catch (e) {
    if (e instanceof MockHttpError) {
      const b = e.body as { message?: string; code?: string; errors?: unknown }
      const res = respon(e.status, { success: false, message: b.message, code: b.code, errors: b.errors ?? null, data: null })
      throw new AxiosError(String(b.message), `ERR_${e.status}`, config, {}, res)
    }
    const res = respon(500, { success: false, message: "Galat di mock: " + String(e), code: "INTERNAL_ERROR", errors: null, data: null })
    throw new AxiosError("mock error", "ERR_500", config, {}, res)
  }
}

import axios, { type AxiosResponse, type InternalAxiosRequestConfig } from "axios"
import { env } from "@/lib/env"
import { toApiError } from "@/lib/api-error"
import { useAuth } from "@/stores/auth-store"
import { useUi } from "@/stores/ui-store"

const AMBANG_LAMBAT_MS = 5000

type Config = InternalAxiosRequestConfig & { _timer?: ReturnType<typeof setTimeout>; _lambat?: boolean }

/** Satu-satunya instance HTTP di aplikasi (T1). Semua modul api/* memakai ini. */
export const http = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: 30_000,
  headers: { "Content-Type": "application/json" },
})

let onUnauthorized: (() => void) | null = null
export function setUnauthorizedHandler(fn: () => void) {
  onUnauthorized = fn
}

function bersihkanTimer(cfg?: Config) {
  if (!cfg) return
  if (cfg._timer) clearTimeout(cfg._timer)
  if (cfg._lambat) useUi.getState().selesaiLambat()
  cfg._lambat = false
}

http.interceptors.request.use((config: Config) => {
  const token = useAuth.getState().token
  if (token) config.headers.set("Authorization", `Bearer ${token}`)
  config._timer = setTimeout(() => {
    config._lambat = true
    useUi.getState().mulaiLambat()
  }, AMBANG_LAMBAT_MS)
  return config
})

/** Envelope backend: { success, message, data, errors }. Sukses unwrap `data`, gagal toApiError. */
http.interceptors.response.use(
  (res: AxiosResponse) => {
    bersihkanTimer(res.config as Config)
    const body = res.data
    if (body && typeof body === "object" && "success" in body) {
      if (body.success === false) {
        const apiErr = toApiError({ response: { data: body } } as unknown)
        return Promise.reject(apiErr)
      }
      res.data = body.data ?? null
    }
    return res
  },
  (err) => {
    bersihkanTimer(err.config as Config)
    const apiErr = toApiError(err)
    const isLogin = String(err.config?.url ?? "").includes("/auth/login")
    if (apiErr.status === 401 && !isLogin) onUnauthorized?.()
    return Promise.reject(apiErr)
  },
)

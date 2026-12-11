const raw = import.meta.env

const bool = (v: string | undefined, fallback = false) =>
  v === undefined || v === "" ? fallback : v === "true" || v === "1"

export interface Env {
  apiBaseUrl: string
  useMock: boolean
  appEnv: "development" | "preview" | "production"
  router: "browser" | "hash"
  dashboardUrl: string
  dashboardSimulasi: boolean
  userManualUrl: string
}

/** Tidak ada secret/kredensial demo di sini (AGENTS.md: jangan simpan di VITE_). */
export const env: Env = {
  apiBaseUrl: raw.VITE_API_BASE_URL ?? "/api/v1",
  useMock: raw.VITE_USE_MOCK === "true",
  appEnv: (raw.VITE_APP_ENV ?? "development") as Env["appEnv"],
  router: (raw.VITE_ROUTER ?? "browser") as Env["router"],
  dashboardUrl: raw.VITE_DASHBOARD_URL ?? "",
  dashboardSimulasi: bool(raw.VITE_DASHBOARD_SIMULASI, true),
  userManualUrl: raw.VITE_USER_MANUAL_URL ?? "",
}

export const isProduction = env.appEnv === "production"

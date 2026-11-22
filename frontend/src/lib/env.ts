const raw = import.meta.env

const bool = (v: string | undefined, fallback = false) =>
  v === undefined || v === "" ? fallback : v === "true" || v === "1"

export const env = {
  apiBaseUrl: raw.VITE_API_BASE_URL ?? "/api/v1",
  appEnv: (raw.VITE_APP_ENV ?? "development") as "development" | "preview" | "production",
  router: (raw.VITE_ROUTER ?? "browser") as "browser" | "hash",
  dashboardUrl: raw.VITE_DASHBOARD_URL ?? "",
  dashboardSimulasi: bool(raw.VITE_DASHBOARD_SIMULASI, true),
  userManualUrl: raw.VITE_USER_MANUAL_URL ?? "",
}

export const isProduction = env.appEnv === "production"
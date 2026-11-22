import { create } from "zustand"
import type { Pengguna } from "@/types/domain"

interface AuthState {
  /** Hanya di memori sesi tab ini. Tidak pernah ditulis ke localStorage/sessionStorage. */
  token: string | null
  pengguna: Pengguna | null
  masuk: (token: string, pengguna: Pengguna) => void
  setPengguna: (p: Pengguna) => void
  keluar: () => void
}

// Token tidak di-persist. Muat ulang halaman selalu gagal tertutup (unauthenticated) karena
// OpenAPI v1 tidak menyediakan refresh token maupun cookie sesi server-side.
export const useAuth = create<AuthState>()((set) => ({
  token: null,
  pengguna: null,
  masuk: (token, pengguna) => set({ token, pengguna }),
  setPengguna: (pengguna) => set({ pengguna }),
  keluar: () => set({ token: null, pengguna: null }),
}))

import { create } from "zustand"
import { createJSONStorage, persist } from "zustand/middleware"
import type { Kanal, MetodePembayaran } from "@/types/domain"

export interface CartItem {
  menuId: string
  jumlah: number
}

interface CartState {
  kanal: Kanal
  items: CartItem[]
  metodePembayaran: MetodePembayaran
  tambah: (menuId: string, jumlah?: number) => void
  setJumlah: (menuId: string, jumlah: number) => void
  hapus: (menuId: string) => void
  setKanal: (k: Kanal) => void
  setMetodePembayaran: (m: MetodePembayaran) => void
  kosongkan: () => void
}

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      kanal: "toko",
      items: [],
      metodePembayaran: "tunai",
      tambah: (menuId, jumlah = 1) =>
        set((s) => {
          const ada = s.items.find((i) => i.menuId === menuId)
          const items = ada
            ? s.items.map((i) => (i.menuId === menuId ? { ...i, jumlah: Math.min(99, Math.max(1, i.jumlah + 1)) } : i))
            : [...s.items, { menuId, jumlah: Math.max(1, Math.min(99, jumlah)) }]
          return { ...s, items }
        }),
      setJumlah: (menuId, jumlah) =>
        set((s) => ({
          ...s,
          items: s.items.map((i) => (i.menuId === menuId ? { ...i, jumlah: Math.max(1, Math.min(99, jumlah)) } : i)),
        })),
      hapus: (menuId) => set((s) => ({ ...s, items: s.items.filter((i) => i.menuId !== menuId) })),
      setKanal: (kanal) => set((s) => ({ ...s, kanal })),
      setMetodePembayaran: (m) => set((s) => ({ ...s, metodePembayaran: m })),
      kosongkan: () => set({ items: [], kanal: "toko", metodePembayaran: "tunai" }),
    }),
    { name: "mrtea-cart", storage: createJSONStorage(() => sessionStorage) },
  ),
)

import { create } from "zustand"
import { persist } from "zustand/middleware"
import { bersihkanPreferensiTema, dengarkanTemaSistem, KUNCI_PERSIST, terapkanTema, type PilihanTema } from "@/lib/tema"

interface TemaState {
  pilihan: PilihanTema
  setPilihan: (pilihan: PilihanTema) => void
}

let hentikanListener = () => {}

function sinkronkanTema(pilihan: PilihanTema) {
  hentikanListener()
  terapkanTema(pilihan)
  hentikanListener = dengarkanTemaSistem(pilihan, () => terapkanTema("sistem"))
}

export const useTema = create<TemaState>()(
  persist(
    (set) => ({
      pilihan: "terang",
      setPilihan: (pilihan) => set({ pilihan }),
    }),
    {
      name: KUNCI_PERSIST,
      onRehydrateStorage: () => (state) => sinkronkanTema(state?.pilihan ?? "terang"),
    },
  ),
)

if (typeof window !== "undefined") {
  bersihkanPreferensiTema()
  sinkronkanTema(useTema.getState().pilihan)
  useTema.subscribe((state, previous) => {
    if (state.pilihan !== previous.pilihan) sinkronkanTema(state.pilihan)
  })
}

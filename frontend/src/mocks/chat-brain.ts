/**
 * Asisten tiruan berbasis kata kunci. Hanya untuk menguji antarmuka.
 * Layanan sungguhan memakai klasifikasi intent, RAG, dan Gemini di sisi AI.
 */
import { rupiah, angka } from "@/lib/format"
import type { Db } from "./db"
import { rekapHarian } from "./logic"
import { tgl } from "./db"

export interface JawabanChat {
  answer: string
  intent: string | null
  refused: boolean
  sources: { type: string; title: string; section?: string | null }[]
}

const SOP: { kunci: RegExp; judul: string; bagian: string; isi: string }[] = [
  {
    kunci: /tutup shift|menutup shift|penutupan|hitung stok|stok fisik/i,
    judul: "SOP Penutupan Shift", bagian: "bagian 2",
    isi: "Saat menutup shift:\n\n1. Pastikan semua pesanan sudah tercatat di PoS.\n2. Hitung stok fisik setiap bahan, gelas dan cup dihitung per buah.\n3. Isi hasil hitung di halaman **Tutup Shift**, lalu periksa selisihnya.\n4. Tekan **Tutup Shift** dan serahkan kunci laci ke karyawan shift berikutnya.",
  },
  {
    kunci: /buka shift|membuka shift|mulai shift|awal shift/i,
    judul: "SOP Buka Shift", bagian: "bagian 1",
    isi: "Saat membuka shift, cocokkan stok awal di layar dengan isi rak. Bila ada yang berbeda, beri tahu pemilik sebelum mulai berjualan, lalu tekan **Buka Shift**.",
  },
  {
    kunci: /shopee|ojol|online/i,
    judul: "SOP Pesanan Shopee Food", bagian: "bagian 1",
    isi: "Pesanan Shopee Food dicatat manual di PoS dengan memilih kanal **Shopee Food** sebelum menekan Simpan. Cocokkan nama menu dan jumlah dengan aplikasi Shopee Food Merchant agar harga yang tercatat sesuai.",
  },
  {
    kunci: /takaran teh|seduh|cara buat teh|penyajian teh|teh tawar|gula sedang|gula manis|gula sedikit/i,
    judul: "SOP Takaran Minuman", bagian: "C.1 Tea",
    isi: "Takaran Tea (250 ml air teh):\n\n- **Tawar:** 0 ml gula + 250 ml air teh\n- **Gula sedikit:** 25 ml gula + 225 ml air teh\n- **Gula sedang (standar):** 40–45 ml gula + 205–210 ml air teh\n- **Gula manis:** 50 ml gula + 200 ml air teh\n\nBila pelanggan tidak menyebut tingkat gula, gunakan **gula sedang (40–45 ml gula + 205–210 ml air teh)**.",
  },
  {
    kunci: /jasuke|jagung/i,
    judul: "SOP Penyajian Jasuke", bagian: "bagian 2",
    isi: "Satu porsi jasuke memakai 120 gram jagung pipil hangat, 10 gram margarin, 20 ml susu kental manis, dan 15 gram keju parut.",
  },
  {
    kunci: /bersih|kebersihan|cuci/i,
    judul: "SOP Kebersihan Area Kasir", bagian: "bagian 1",
    isi: "Lap meja kasir setiap pergantian shift, buang sampah gelas sebelum penuh, dan cuci wadah sirup minimal sekali sehari di akhir Shift Malam.",
  },
]

const DI_LUAR = /cuaca|politik|presiden|pilkada|bola|film|lagu|pacar|coding|python|resep (?!teh|jasuke)|saham|kripto|bitcoin|berita/i

export function jawab(db: Db, pertanyaan: string): JawabanChat {
  const q = pertanyaan.toLowerCase()

  if (DI_LUAR.test(q)) {
    return {
      intent: "di_luar_konteks", refused: true, sources: [],
      answer: "Pertanyaan itu di luar cakupan Asisten Toko. Saya bisa membantu soal SOP, stok bahan, dan penjualan Mr. Tea & Jasuke.",
    }
  }

  const sop = SOP.find((s) => s.kunci.test(q))
  if (sop && !/sisa|stok (teh|gula|gelas|jagung|keju)/i.test(q)) {
    return {
      intent: "sop", refused: false, answer: sop.isi,
      sources: [{ type: "SOP", title: sop.judul, section: sop.bagian }],
    }
  }

  if (/stok|sisa|habis|tinggal/.test(q)) {
    const cocok = db.ingredients.filter((b) => b.name.toLowerCase().split(" ").some((kata) => kata.length > 3 && q.includes(kata)))
    if (cocok.length) {
      const baris = cocok.map((b) => `- ${b.name}: **${angka(b.currentStock, 0)} ${b.unit}**${b.isLow ? " (hampir habis)" : ""}`)
      return { intent: "cek_stok", refused: false, answer: `Stok tercatat saat ini:\n\n${baris.join("\n")}`, sources: [{ type: "DATA", title: "Data stok aplikasi" }] }
    }
    const menipis = db.ingredients.filter((b) => b.isLow)
    return {
      intent: "cek_stok", refused: false,
      answer: menipis.length
        ? `Bahan yang hampir habis:\n\n${menipis.map((b) => `- ${b.name}: ${angka(b.currentStock, 0)} ${b.unit}`).join("\n")}`
        : "Semua bahan masih di atas stok minimum.",
      sources: [{ type: "DATA", title: "Data stok aplikasi" }],
    }
  }

  if (/omzet|penjualan|pendapatan|laku|terlaris/.test(q)) {
    const r = rekapHarian(db, tgl(new Date()))
    if (!r || r.totalOrders === 0) return { intent: "penjualan", refused: false, answer: "Belum ada penjualan yang tercatat hari ini.", sources: [{ type: "DATA", title: "Data penjualan aplikasi" }] }
    const top = r.topMenu.slice(0, 3).map((m) => `${m.name} (${m.totalQty})`).join(", ")
    return {
      intent: "penjualan", refused: false,
      answer: `Hari ini tercatat **${r.totalOrders} pesanan** dengan omzet **${rupiah(r.totalRevenue)}**. Menu terlaris: ${top}.`,
      sources: [{ type: "DATA", title: "Data penjualan aplikasi" }],
    }
  }

  if (/harga|menu|berapa/.test(q)) {
    const m = db.menuItems.find((x) => x.isActive && q.includes(x.name.toLowerCase()))
    if (m) {
      return {
        intent: "info_menu", refused: false,
        answer: `${m.name}: ${rupiah(m.price)} di toko${m.hargaShopee ? ` dan ${rupiah(m.hargaShopee)} di Shopee Food` : ""}.`,
        sources: [{ type: "DATA", title: "Data master menu" }],
      }
    }
  }

  return {
    intent: "di_luar_konteks", refused: true, sources: [],
    answer: "Saya belum menemukan jawaban untuk pertanyaan itu. Coba tanyakan SOP tertentu, sisa stok bahan, atau omzet hari ini.",
  }
}

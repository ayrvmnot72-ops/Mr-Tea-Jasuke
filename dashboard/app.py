import json
from pathlib import Path
import altair as alt
import numpy as np
import pandas as pd
import streamlit as st

st.set_page_config(page_title="Dashboard Mr.Tea & Jasuke", layout="wide")


def cari_folder_data():
    # cek lokasi folder data_bersih baik saat dijalankan dari root repo maupun dari folder dashboard
    base = Path(__file__).resolve().parent
    kandidat = [
        base.parent / "data" / "data_bersih",
        base.parent.parent,
        base.parent / "modeling" / "data_bersih",
        Path("data/data_bersih"),
        Path("../data/data_bersih"),
    ]
    for p in kandidat:
        if (p / "4_rekap_keuangan_harian_clean.csv").exists():
            return p
    for root in (base.parent, Path(".")):
        for found in root.rglob("4_rekap_keuangan_harian_clean.csv"):
            return found.parent
    return kandidat[0]


def cari_folder_model(data_dir):
    base = Path(__file__).resolve().parent
    kandidat = [
        data_dir / "models",
        base.parent / "modeling" / "data_bersih" / "models",
        base.parent / "data" / "data_bersih" / "models",
        base.parent / "data" / "data_bersih" / "Output_DS_Setelah_EDA_Ayu_A26-CS164" / "modeling" / "data_bersih" / "models",
        Path("data/data_bersih/Output_DS_Setelah_EDA_Ayu_A26-CS164/modeling/data_bersih/models"),
        Path("data/data_bersih/models"),
    ]
    for p in kandidat:
        if (p / "forecast_model_v1.json").exists():
            return p
    for root in (base.parent, Path(".")):
        for found in root.rglob("forecast_model_v1.json"):
            return found.parent
    return kandidat[0]


DATA_DIR = cari_folder_data()
MODEL_DIR = cari_folder_model(DATA_DIR)


@st.cache_data
def muat_semua_data():
    menu = pd.read_csv(DATA_DIR / "1_master_menu_takaran_clean.csv")
    bahan = pd.read_csv(DATA_DIR / "2_master_bahan_baku_clean.csv")
    jual = pd.read_csv(DATA_DIR / "3_transaksi_penjualan_shift_clean.csv")
    uang = pd.read_csv(DATA_DIR / "4_rekap_keuangan_harian_clean.csv")
    stok = pd.read_csv(DATA_DIR / "5_log_stok_harian_bahan_clean.csv")

    for df in (jual, uang, stok):
        df["tanggal"] = pd.to_datetime(df["tanggal"])

    return menu, bahan, jual, uang, stok


def muat_model_forecast():
    eval_path = MODEL_DIR / "evaluasi_metrik_forecasting.csv"
    model_path = MODEL_DIR / "forecast_model_v1.json"
    eval_df = pd.read_csv(eval_path) if eval_path.exists() else None
    model_json = None
    if model_path.exists():
        with open(model_path, "r", encoding="utf-8") as f:
            model_json = json.load(f)
    return eval_df, model_json


def format_rp(angka):
    return f"Rp{angka:,.0f}".replace(",", ".")


SKALA_GRAS_HIJAU = ["#bbf7d0", "#4ade80", "#16a34a", "#166534", "#064e3b"]


def buat_bar_gradien_hijau(
    df, x_col, y_col, x_title, y_title, urutkan=False, format_y=",.0f"
):
    x_enc = alt.X(
        f"{x_col}:N",
        title=x_title,
        sort="-y" if urutkan else None,
        axis=alt.Axis(labelAngle=-25 if len(df) > 4 else 0),
    )
    return (
        alt.Chart(df)
        .mark_bar(cornerRadiusTopLeft=5, cornerRadiusTopRight=5)
        .encode(
            x=x_enc,
            y=alt.Y(f"{y_col}:Q", title=y_title),
            color=alt.Color(
                f"{y_col}:Q",
                scale=alt.Scale(range=SKALA_GRAS_HIJAU),
                legend=None,
            ),
            tooltip=[
                alt.Tooltip(f"{x_col}:N", title=x_title),
                alt.Tooltip(f"{y_col}:Q", title=y_title, format=format_y),
            ],
        )
        .properties(height=340)
    )


menu_df, bahan_df, jual_df, uang_df, stok_df = muat_semua_data()
eval_df, model_json = muat_model_forecast()

st.title("Dashboard Operasional & Analitik Mr.Tea & Jasuke")
st.caption("Periode data: 1 September - 14 November 2026 | Capstone A26-CS164")

# filter di sidebar
st.sidebar.header("Filter Data")
tgl_min = uang_df["tanggal"].min().date()
tgl_max = uang_df["tanggal"].max().date()
rentang_tgl = st.sidebar.date_input(
    "Rentang Tanggal",
    value=(tgl_min, tgl_max),
    min_value=tgl_min,
    max_value=tgl_max,
)

sumber_opsi = st.sidebar.selectbox("Sumber Data", ["Semua", "Asli", "Simulasi"])
shift_opsi = st.sidebar.multiselect(
    "Shift Penjualan",
    options=["Shift 1", "Shift 2", "Shift 3"],
    default=["Shift 1", "Shift 2", "Shift 3"],
)

# info pembeda data asli vs simulasi
st.sidebar.info(
    "Catatan data: 1-14 Nov 2026 memakai data asli UMKM, "
    "sedangkan 1 Sep-31 Okt 2026 adalah data simulasi. "
    "Takaran resep masih berstatus asumsi menunggu konfirmasi pemilik."
)

# terapkan filter tanggal
if isinstance(rentang_tgl, tuple) and len(rentang_tgl) == 2:
    tgl_awal, tgl_akhir = pd.Timestamp(rentang_tgl[0]), pd.Timestamp(rentang_tgl[1])
else:
    tgl_awal, tgl_akhir = pd.Timestamp(tgl_min), pd.Timestamp(tgl_max)

uang_f = uang_df[(uang_df["tanggal"] >= tgl_awal) & (uang_df["tanggal"] <= tgl_akhir)].copy()
jual_f = jual_df[(jual_df["tanggal"] >= tgl_awal) & (jual_df["tanggal"] <= tgl_akhir)].copy()
stok_f = stok_df[(stok_df["tanggal"] >= tgl_awal) & (stok_df["tanggal"] <= tgl_akhir)].copy()

if sumber_opsi != "Semua":
    uang_f = uang_f[uang_f["sumber_data"] == sumber_opsi]
    jual_f = jual_f[jual_f["sumber_data"] == sumber_opsi]
    if sumber_opsi == "Asli":
        stok_f = stok_f[stok_f["sumber_data"].str.contains("Asli", na=False)]
    else:
        stok_f = stok_f[stok_f["sumber_data"] == "Simulasi"]

if shift_opsi:
    jual_f = jual_f[jual_f["shift"].isin(shift_opsi)]

# penanda status data yang sedang tampil
jumlah_asli = int((uang_f["sumber_data"] == "Asli").sum())
jumlah_sim = int((uang_f["sumber_data"] == "Simulasi").sum())
st.info(f"Data ditampilkan: {len(uang_f)} hari ({jumlah_asli} hari Asli, {jumlah_sim} hari Simulasi)")

tab1, tab2, tab3, tab4 = st.tabs([
    "Ringkasan Omset",
    "Menu & Shift",
    "Stok & Risiko",
    "Forecasting H+1",
])

with tab1:
    total_omset = uang_f["total_omset_kotor_rp"].sum()
    total_keluar = uang_f["total_pengeluaran_rp"].sum()
    total_bersih = uang_f["pendapatan_bersih_rp"].sum()
    rata_omset = uang_f["total_omset_kotor_rp"].mean() if len(uang_f) > 0 else 0

    c1, c2, c3, c4 = st.columns(4)
    c1.metric("Total Omset Kotor", format_rp(total_omset))
    c2.metric("Total Pengeluaran", format_rp(total_keluar))
    c3.metric("Pendapatan Bersih", format_rp(total_bersih))
    c4.metric("Rata-rata Omset / Hari", format_rp(rata_omset))

    st.subheader("Tren Omset & Pendapatan Bersih Harian")
    if len(uang_f) > 0:
        grafik_uang = (
            uang_f[["tanggal", "total_omset_kotor_rp", "pendapatan_bersih_rp"]]
            .rename(
                columns={
                    "total_omset_kotor_rp": "Omset Kotor (Rp)",
                    "pendapatan_bersih_rp": "Pendapatan Bersih (Rp)",
                }
            )
            .melt(id_vars="tanggal", var_name="Kategori", value_name="Nilai")
        )
        garis_uang = (
            alt.Chart(grafik_uang)
            .mark_line(strokeWidth=2.5)
            .encode(
                x=alt.X("tanggal:T", title="Tanggal"),
                y=alt.Y("Nilai:Q", title="Nominal (Rp)"),
                color=alt.Color(
                    "Kategori:N",
                    scale=alt.Scale(
                        domain=["Omset Kotor (Rp)", "Pendapatan Bersih (Rp)"],
                        range=["#065f46", "#22c55e"],
                    ),
                    legend=alt.Legend(orient="top", title=None),
                ),
            )
        )
        titik_uang = (
            alt.Chart(grafik_uang)
            .mark_circle(size=55)
            .encode(
                x="tanggal:T",
                y="Nilai:Q",
                color=alt.Color(
                    "Nilai:Q",
                    scale=alt.Scale(range=SKALA_GRAS_HIJAU),
                    legend=None,
                ),
                tooltip=[
                    alt.Tooltip("tanggal:T", title="Tanggal"),
                    alt.Tooltip("Kategori:N", title="Kategori"),
                    alt.Tooltip("Nilai:Q", title="Nominal (Rp)", format=",.0f"),
                ],
            )
        )
        st.altair_chart(
            (garis_uang + titik_uang).resolve_scale(color="independent").properties(height=360),
            alt="Tren omset kotor dan pendapatan bersih harian dalam gradien hijau",
        )

        st.subheader("Perbandingan Pembayaran Cash vs QRIS")
        bayar_df = pd.DataFrame({
            "Metode": ["Cash", "QRIS"],
            "Total (Rp)": [uang_f["total_cash_rp"].sum(), uang_f["total_qris_rp"].sum()],
        })
        st.altair_chart(
            buat_bar_gradien_hijau(bayar_df, "Metode", "Total (Rp)", "Metode", "Total (Rp)"),
            alt="Perbandingan total pembayaran Cash dan QRIS",
        )

with tab2:
    st.subheader("10 Menu Terlaris (Berdasarkan Qty)")
    if len(jual_f) > 0:
        top_menu = (
            jual_f.groupby("nama_menu", as_index=False)
            .agg(total_qty=("qty", "sum"), total_omset=("total_rp", "sum"))
            .sort_values("total_qty", ascending=False)
            .head(10)
        )
        st.altair_chart(
            buat_bar_gradien_hijau(
                top_menu, "nama_menu", "total_qty", "Menu", "Total Qty", urutkan=True
            ),
            alt="Sepuluh menu terlaris berdasarkan jumlah terjual",
        )
        st.dataframe(top_menu, width="stretch", hide_index=True)

        col_a, col_b = st.columns(2)
        with col_a:
            st.subheader("Omset per Shift")
            per_shift = (
                jual_f.groupby("shift", as_index=False)["total_rp"]
                .sum()
            )
            st.altair_chart(
                buat_bar_gradien_hijau(
                    per_shift, "shift", "total_rp", "Shift", "Total Omset (Rp)"
                ),
                alt="Total omset per shift penjualan",
            )
        with col_b:
            st.subheader("Transaksi per Kanal")
            per_kanal = (
                jual_f.groupby("kanal", as_index=False)["qty"]
                .sum()
            )
            st.altair_chart(
                buat_bar_gradien_hijau(
                    per_kanal, "kanal", "qty", "Kanal", "Total Qty", urutkan=True
                ),
                alt="Jumlah transaksi per kanal penjualan",
            )

with tab3:
    st.subheader("Distribusi Status Risiko Stok")
    if len(stok_f) > 0:
        status_cnt = (
            stok_f["status_risiko_stok"]
            .value_counts()
            .rename_axis("status_risiko_stok")
            .reset_index(name="jumlah")
        )
        st.altair_chart(
            buat_bar_gradien_hijau(
                status_cnt, "status_risiko_stok", "jumlah", "Status Risiko", "Jumlah Hari", urutkan=True
            ),
            alt="Distribusi status risiko stok bahan baku",
        )

        st.subheader("Ringkasan Pemakaian & Risiko per Bahan")
        ringkas_stok = (
            stok_f.groupby(["id_bahan", "nama_bahan", "satuan"], as_index=False)
            .agg(
                rata_pakai_harian=("pemakaian_sistem", "mean"),
                hari_waspada_kritis=("status_risiko_stok", lambda s: int((s != "Aman").sum())),
                total_selisih_absolut=("selisih_stok", lambda s: float(s.abs().sum())),
            )
            .sort_values("hari_waspada_kritis", ascending=False)
        )
        ringkas_stok["rata_pakai_harian"] = ringkas_stok["rata_pakai_harian"].round(1)
        ringkas_stok["total_selisih_absolut"] = ringkas_stok["total_selisih_absolut"].round(1)
        st.dataframe(ringkas_stok, width="stretch", hide_index=True)

with tab4:
    st.subheader("Evaluasi & Prediksi Kebutuhan Bahan Baku Besok (H+1)")
    if eval_df is None or model_json is None:
        st.warning("File model belum ditemukan. Jalankan `python train_forecasting.py` di folder `data/data_bersih` terlebih dahulu.")
    else:
        # hitung estimasi H+1 dari tanggal terakhir di log stok
        tgl_terakhir = stok_df["tanggal"].max()
        st.caption(f"Estimasi kebutuhan untuk H+1 setelah tanggal terakhir data ({tgl_terakhir.date()})")

        total_qty = jual_df.groupby("tanggal")["qty"].sum()
        shopee_qty = jual_df[jual_df["kanal"] == "Shopee Food"].groupby("tanggal")["qty"].sum()
        porsi_shopee = (shopee_qty / total_qty).fillna(0.0)

        baris_pred = []
        for id_bahan, sub in stok_df.sort_values("tanggal").groupby("id_bahan"):
            nama = sub["nama_bahan"].iloc[0]
            satuan = sub["satuan"].iloc[0]
            info_m = model_json["models"].get(id_bahan)
            if not info_m or len(sub) < 8:
                continue

            pakai = sub["pemakaian_sistem"].values
            ma7 = float(np.mean(pakai[-7:]))

            # bentuk fitur T8 untuk hari terakhir
            x = np.array([
                float(pakai[-1]),
                float(pakai[-2]),
                float(pakai[-8]),
                ma7,
                float(tgl_terakhir.dayofweek),
                float(1 if tgl_terakhir.dayofweek >= 5 else 0),
                float(porsi_shopee.get(tgl_terakhir, 0.0)),
            ])
            r = info_m["ridge_t8"]
            xs = (x - np.array(r["mean"])) / np.array(r["std"])
            pred_ridge = max(0.0, float(r["intercept"] + xs @ np.array(r["coef"])))

            pilihan = info_m["model_terpilih"]
            rekomendasi = pred_ridge if pilihan == "ridge_t8" else ma7

            baris_pred.append({
                "id_bahan": id_bahan,
                "nama_bahan": nama,
                "satuan": satuan,
                "stok_fisik_terakhir": round(float(sub["stok_akhir_fisik"].iloc[-1]), 1),
                "estimasi_besok": round(rekomendasi, 1),
                "model_dipakai": pilihan,
            })

        pred_df = pd.DataFrame(baris_pred)
        st.dataframe(pred_df, width="stretch", hide_index=True)

        st.subheader("Perbandingan Metrik Model vs Baseline MA-7 (Data Test 1-13 Nov)")
        st.dataframe(eval_df, width="stretch", hide_index=True)

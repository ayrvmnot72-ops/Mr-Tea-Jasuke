import pandas as pd
from pathlib import Path

# Gathering Data
penjualan_df = pd.read_csv("../3_transaksi_penjualan_shift.csv")
penjualan_df.head()

#Assessing Data
penjualan_df.info()
print("Jumlah data kosong:")
print(penjualan_df.isna().sum())
print("Jumlah duplikasi:", penjualan_df.duplicated().sum())
print(penjualan_df["kategori"].value_counts())
penjualan_df.describe()

#Cleaning Data
print(penjualan_df["catatan_anomali"].value_counts(dropna=False))
print(penjualan_df[penjualan_df["catatan_anomali"].isna()])
penjualan_df.fillna(value="Tidak Ada Anomali", inplace=True)
print("Jumlah data kosong:")
print(penjualan_df.isna().sum())

datetime_columns = ["tanggal"]
for column in datetime_columns: penjualan_df[column] = pd.to_datetime(penjualan_df[column], errors="coerce")
penjualan_df.info()

#Saving Cleaned Data
penjualan_df.to_csv("3_transaksi_penjualan_shift_clean.csv", index=False)

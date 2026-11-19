import pandas as pd
from pathlib import Path

# Gathering Data
stok_df = pd.read_csv("../5_log_stok_harian_bahan.csv")
stok_df.head()

#Assessing Data
stok_df.info()
print("Jumlah data kosong:")
print(stok_df.isna().sum())
print("Jumlah duplikasi:", stok_df.duplicated().sum())
print(stok_df["nama_bahan"].value_counts())
stok_df.describe()

#Cleaning Data
datetime_columns = ["tanggal"]
for column in datetime_columns: stok_df[column] = pd.to_datetime(stok_df[column], errors="coerce")
stok_df.info()
stok_df.to_csv("5_log_stok_harian_bahan_clean.csv", index=False)
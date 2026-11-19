import pandas as pd
from pathlib import Path

# Gathering Data
bahan_df = pd.read_csv("../2_master_bahan_baku.csv")
bahan_df.head()

#Assessing Data
bahan_df.info()
print("Jumlah data kosong:")
print(bahan_df.isna().sum())
print("Jumlah duplikasi:", bahan_df.duplicated().sum())
print(bahan_df["kategori"].value_counts())
print("\nNegative values:")
print(bahan_df.select_dtypes(include="number").lt(0).sum())
print("\nStock threshold issues:")
print((bahan_df["stok_kritis"] > bahan_df["stok_min_waspada"]).sum())
bahan_df.describe()

# Saving cleaned data
bahan_df.to_csv("2_master_bahan_baku_clean.csv", index=False)
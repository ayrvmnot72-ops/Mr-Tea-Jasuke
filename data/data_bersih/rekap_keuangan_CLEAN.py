import pandas as pd
from pathlib import Path

# Gathering Data
keuangan_df = pd.read_csv("../4_rekap_keuangan_harian.csv")
keuangan_df.head()

#Assessing Data
keuangan_df.info()
print("Jumlah data kosong:")
print(keuangan_df.isna().sum())
print("Jumlah duplikasi:", keuangan_df.duplicated().sum())
print((keuangan_df.select_dtypes(include="number") < 0).sum())
keuangan_df.describe()

#Cleaning Data
datetime_columns = ["tanggal"]
for column in datetime_columns: keuangan_df[column] = pd.to_datetime(keuangan_df[column], errors="coerce")
keuangan_df.to_csv("4_rekap_keuangan_harian_clean.csv", index=False)
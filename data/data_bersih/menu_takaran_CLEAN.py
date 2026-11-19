import pandas as pd
from pathlib import Path

# Gathering Data
takaran_df = pd.read_csv("../1_master_menu_takaran.csv")
takaran_df.head()

#Assessing Data
takaran_df.info()
takaran_df.isna().sum
print("Jumlah data kosong:")
print(takaran_df.isna().sum())
print("Jumlah duplikasi:", takaran_df.duplicated().sum())
print(takaran_df["kategori"].value_counts())
takaran_df.describe()

# Saving cleaned data
takaran_df.to_csv("1_master_menu_takaran_clean.csv", index=False)

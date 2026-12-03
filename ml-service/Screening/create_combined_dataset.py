import pandas as pd
import numpy as np
from scipy.io import arff
import os

def create_combined_dataset():
    print("=" * 70)
    print("Generating Combined Harmonized Autism Dataset...")
    print("=" * 70)

    # 1. Load Autism_Data.csv
    csv_file = "Autism_Data.csv"
    if not os.path.exists(csv_file):
        raise FileNotFoundError(f"Missing {csv_file}")
    
    df_csv = pd.read_csv(csv_file)
    print(f"Loaded {csv_file}: {df_csv.shape[0]} rows, {df_csv.shape[1]} columns")

    # 2. Load Autism-Child-Data.arff
    arff_file = "Autism-Child-Data.arff"
    if not os.path.exists(arff_file):
        raise FileNotFoundError(f"Missing {arff_file}")

    data_arff, _ = arff.loadarff(arff_file)
    df_arff = pd.DataFrame(data_arff)
    for col in df_arff.columns:
        if df_arff[col].dtype == object:
            df_arff[col] = df_arff[col].apply(lambda x: x.decode('utf-8') if isinstance(x, bytes) else x)

    # Column mapping from ARFF to standard schema
    arff_mapping = {
        'A1_Score': 'A1', 'A2_Score': 'A2', 'A3_Score': 'A3', 'A4_Score': 'A4', 'A5_Score': 'A5',
        'A6_Score': 'A6', 'A7_Score': 'A7', 'A8_Score': 'A8', 'A9_Score': 'A9', 'A10_Score': 'A10',
        'age': 'Age', 'gender': 'Sex', 'jundice': 'Jauundice', 'austim': 'Family_ASD', 'Class/ASD': 'Class'
    }
    df_arff_matched = df_arff[list(arff_mapping.keys())].rename(columns=arff_mapping)
    print(f"Loaded {arff_file}: {df_arff_matched.shape[0]} rows (unmatched metadata columns excluded)")

    # 3. Align and Merge
    common_features = [
        'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9', 'A10',
        'Age', 'Sex', 'Jauundice', 'Family_ASD', 'Class'
    ]

    df_csv_aligned = df_csv[common_features].copy()
    df_arff_aligned = df_arff_matched[common_features].copy()
    combined_df = pd.concat([df_csv_aligned, df_arff_aligned], ignore_index=True)

    # 4. Standardize Data Types & Clean
    for col in ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9', 'A10']:
        combined_df[col] = pd.to_numeric(combined_df[col], errors='coerce').fillna(0).astype(int)

    combined_df['Age'] = pd.to_numeric(combined_df['Age'], errors='coerce')
    combined_df['Age'] = combined_df['Age'].fillna(combined_df['Age'].median()).astype(float)

    # Binary encodings
    combined_df['Sex'] = combined_df['Sex'].astype(str).str.lower().str.strip().map({'m': 'm', 'f': 'f', '1': 'm', '0': 'f'}).fillna('m')
    combined_df['Jauundice'] = combined_df['Jauundice'].astype(str).str.lower().str.strip().map({'yes': 'yes', 'no': 'no', '1': 'yes', '0': 'no'}).fillna('no')
    combined_df['Family_ASD'] = combined_df['Family_ASD'].astype(str).str.lower().str.strip().map({'yes': 'yes', 'no': 'no', '1': 'yes', '0': 'no'}).fillna('no')
    combined_df['Class'] = combined_df['Class'].astype(str).str.strip().str.upper().map({'YES': 'YES', 'NO': 'NO', '1': 'YES', '0': 'NO'}).fillna('NO')

    # Save to file
    output_path = "Combined_Autism_Data.csv"
    combined_df.to_csv(output_path, index=False)
    print(f"\n[OK] Combined dataset successfully saved to '{output_path}'")
    print(f"Total instances: {len(combined_df)}")
    print(f"Class counts:\n{combined_df['Class'].value_counts()}")
    return combined_df

if __name__ == "__main__":
    create_combined_dataset()

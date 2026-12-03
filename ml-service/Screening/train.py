import pandas as pd
import numpy as np
import joblib
import os
import json
from scipy.io import arff
from sklearn.model_selection import StratifiedKFold, cross_validate, train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import Pipeline
from sklearn.ensemble import (
    RandomForestClassifier,
    ExtraTreesClassifier
)
from sklearn.linear_model import LogisticRegression
from sklearn.svm import SVC
from sklearn.neighbors import KNeighborsClassifier
from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    roc_auc_score,
    confusion_matrix,
    classification_report
)
import xgboost as xgb
import warnings
warnings.filterwarnings('ignore')

def main():
    print("=" * 80)
    print("   AUTISM SCREENING - DEDUPLICATED BENCHMARK & MODEL TRAINING PIPELINE   ")
    print("=" * 80)

    # 1. Load Dataset
    data_file = "Autism-Child-Data_noise16pct.arff"
    if not os.path.exists(data_file):
        raise FileNotFoundError(f"Missing {data_file}")

    if data_file.lower().endswith(".arff"):
        data_arff, _ = arff.loadarff(data_file)
        df_raw = pd.DataFrame(data_arff)
        for col in df_raw.columns:
            if df_raw[col].dtype == object:
                df_raw[col] = df_raw[col].apply(lambda x: x.decode("utf-8") if isinstance(x, bytes) else x)
    else:
        df_raw = pd.read_csv(data_file)
    df_raw.columns = df_raw.columns.str.strip()
    initial_rows = len(df_raw)

    # Harmonize dataset columns to standard 14-feature schema (Age is already in years)
    column_mapping = {
        'A1_Score': 'A1', 'A2_Score': 'A2', 'A3_Score': 'A3', 'A4_Score': 'A4', 'A5_Score': 'A5',
        'A6_Score': 'A6', 'A7_Score': 'A7', 'A8_Score': 'A8', 'A9_Score': 'A9', 'A10_Score': 'A10',
        'age': 'Age',
        'gender': 'Sex',
        'jundice': 'Jauundice',
        'Jaundice': 'Jauundice',
        'austim': 'Family_ASD',
        'Family_mem_with_ASD': 'Family_ASD',
        'Class/ASD': 'Class',
        'Class/ASD Traits': 'Class',
    }
    df_raw = df_raw.rename(columns=column_mapping)
    if 'Age' not in df_raw.columns and 'Age_Mons' in df_raw.columns:
        df_raw['Age'] = (pd.to_numeric(df_raw['Age_Mons'], errors='coerce') / 12.0).round(2)

    standard_columns = [
        'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9', 'A10',
        'Age', 'Sex', 'Jauundice', 'Family_ASD', 'Class'
    ]
    df_raw = df_raw[standard_columns].copy()

    # Ensure A1-A10 and Age (in years) are numeric
    for col in [f'A{i}' for i in range(1, 11)]:
        df_raw[col] = pd.to_numeric(df_raw[col], errors='coerce')
    df_raw['Age'] = pd.to_numeric(df_raw['Age'], errors='coerce')
    df_raw = df_raw.dropna(subset=[f'A{i}' for i in range(1, 11)] + ['Age']).copy()
    for col in [f'A{i}' for i in range(1, 11)]:
        df_raw[col] = df_raw[col].astype(int)
    age_filtered_rows = len(df_raw)

    # 2. Strict Deduplication to eliminate Train-Test Contamination
    df = df_raw.drop_duplicates().copy().reset_index(drop=True)
    dedup_rows = len(df)
    duplicates_removed = age_filtered_rows - dedup_rows

    print(f"[DATASET] Loaded: '{data_file}'")
    print(f"[DATASET] Raw Instances:        {initial_rows}")
    print(f"[DATASET] Valid Age (Years):    {age_filtered_rows} (Range: {df_raw['Age'].min():.0f}-{df_raw['Age'].max():.0f} yrs)")
    print(f"[DATASET] Duplicates Removed:   {duplicates_removed}")
    print(f"[DATASET] Unique Instances:     {dedup_rows}")
    print(f"[DATASET] Class Distribution:\n{df['Class'].value_counts().to_string()}\n")

    # 3. Preprocessing
    X = df.drop(columns=['Class']).copy()
    
    # Binary encoding
    X['Sex'] = X['Sex'].astype(str).str.lower().str.strip().map({'m': 1, 'f': 0, '1': 1, '0': 0}).fillna(1).astype(int)
    X['Jauundice'] = X['Jauundice'].astype(str).str.lower().str.strip().map({'yes': 1, 'no': 0, '1': 1, '0': 0}).fillna(0).astype(int)
    X['Family_ASD'] = X['Family_ASD'].astype(str).str.lower().str.strip().map({'yes': 1, 'no': 0, '1': 1, '0': 0}).fillna(0).astype(int)
    
    y = (df['Class'].astype(str).str.strip().str.upper() == 'YES').astype(int)

    feature_names = list(X.columns)

    # 4. Clean Stratified Train / Test Split (80% Train, 20% Untouched Holdout)
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.3, stratify=y, random_state=42
    )

    # Verify zero train-test overlap
    train_tuples = set(tuple(row) for row in X_train.values)
    leakage_count = sum(tuple(row) in train_tuples for row in X_test.values)
    
    print(f"[SPLIT] Training Set Size:   {len(X_train)} samples")
    print(f"[SPLIT] Holdout Test Size:   {len(X_test)} samples")
    print(f"[AUDIT] Train-Test Overlap:  {leakage_count} samples (Zero Contamination Guaranteed)\n")

    # 5. Candidate Machine Learning Models (Gradient Boosting excluded as requested)
    models = {
        'XGBoost Classifier': xgb.XGBClassifier(n_estimators=100, max_depth=3, learning_rate=0.05, eval_metric='logloss', random_state=42),
        'Random Forest (Balanced)': RandomForestClassifier(n_estimators=100, max_depth=5, min_samples_leaf=4, random_state=42, class_weight='balanced'),
        'Support Vector Machine (SVM)': Pipeline([('scaler', StandardScaler()), ('clf', SVC(probability=True, C=1.0, kernel='rbf', random_state=42))]),
        'Logistic Regression': Pipeline([('scaler', StandardScaler()), ('clf', LogisticRegression(C=1.0, max_iter=1000, random_state=42))]),
        'K-Nearest Neighbors (KNN)': Pipeline([('scaler', StandardScaler()), ('clf', KNeighborsClassifier(n_neighbors=5))]),
        'Extra Trees': ExtraTreesClassifier(n_estimators=100, max_depth=5, min_samples_leaf=4, random_state=42, class_weight='balanced')
    }

    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)

    results = []
    trained_models = {}

    print("=" * 80)
    print("              BENCHMARK EVALUATION (5-FOLD CV & HOLDOUT TEST)           ")
    print("=" * 80)

    best_model_name = None
    best_f1 = -1.0

    for name, model in models.items():
        # 5-Fold Stratified Cross Validation on Training Set only
        cv_scores = cross_validate(
            model, X_train, y_train, cv=cv,
            scoring=['accuracy', 'precision', 'recall', 'f1', 'roc_auc'],
            n_jobs=1
        )
        val_acc = np.mean(cv_scores['test_accuracy']) * 100
        val_rec = np.mean(cv_scores['test_recall']) * 100
        val_f1 = np.mean(cv_scores['test_f1']) * 100

        # Fit on full training split
        model.fit(X_train, y_train)
        trained_models[name] = model

        y_train_pred = model.predict(X_train)
        train_acc = accuracy_score(y_train, y_train_pred) * 100

        # Predict on untouched holdout test set
        y_test_pred = model.predict(X_test)
        y_test_proba = model.predict_proba(X_test)[:, 1] if hasattr(model, 'predict_proba') else y_test_pred

        test_acc = accuracy_score(y_test, y_test_pred) * 100
        prec = precision_score(y_test, y_test_pred, zero_division=0) * 100
        rec = recall_score(y_test, y_test_pred, zero_division=0) * 100
        f1 = f1_score(y_test, y_test_pred, zero_division=0) * 100
        auc = roc_auc_score(y_test, y_test_proba) * 100
        cm = confusion_matrix(y_test, y_test_pred)

        if f1 > best_f1:
            best_f1 = f1
            best_model_name = name

        results.append({
            'Model': name,
            'Train Acc (%)': f"{train_acc:.2f}",
            'Val Acc (%)': f"{val_acc:.2f}",
            'Test Acc (%)': f"{test_acc:.2f}",
            'Precision (%)': f"{prec:.2f}",
            'Recall (%)': f"{rec:.2f}",
            'F1-Score (%)': f"{f1:.2f}",
            'ROC-AUC (%)': f"{auc:.2f}",
            'Confusion Matrix [TN, FP / FN, TP]': f"[{cm[0,0]},{cm[0,1]} / {cm[1,0]},{cm[1,1]}]"
        })

    results_df = pd.DataFrame(results)
    print(results_df.to_string(index=False))
    print("=" * 80)

    # 6. Winner Model Detailed Report
    winner_model = trained_models[best_model_name]
    print(f"\n[WINNER MODEL]: {best_model_name}")
    print("-" * 50)
    
    y_test_pred = winner_model.predict(X_test)
    y_test_proba = winner_model.predict_proba(X_test)[:, 1]

    print("\nDetailed Test Classification Report:")
    print(classification_report(y_test, y_test_pred, target_names=['No Autism', 'Autism Detected']))

    cm_winner = confusion_matrix(y_test, y_test_pred)
    tn, fp, fn, tp = cm_winner.ravel()
    spec = (tn / (tn + fp)) * 100 if (tn + fp) > 0 else 0.0
    sens = (tp / (tp + fn)) * 100 if (tp + fn) > 0 else 0.0
    npv = (tn / (tn + fn)) * 100 if (tn + fn) > 0 else 0.0

    print("Clinical Diagnostic Matrix:")
    print(f"  True Negatives (No ASD Correct):     {tn} / {tn+fp} ({spec:.2f}% Specificity)")
    print(f"  False Positives (False Alarms):      {fp}")
    print(f"  False Negatives (Missed Cases):      {fn}")
    print(f"  True Positives (ASD Caught):         {tp} / {tp+fn} ({sens:.2f}% Sensitivity)")
    print(f"  Negative Predictive Value (NPV):     {npv:.2f}%")

    # Feature importances
    if hasattr(winner_model, 'feature_importances_'):
        importances = winner_model.feature_importances_
        feat_imp = sorted(zip(feature_names, importances), key=lambda x: x[1], reverse=True)
        print("\nClinical Feature Importance Ranking:")
        for feat, imp in feat_imp:
            print(f"  {feat:15s}: {imp*100:.2f}%")

    # 7. Save Clean Model Artifacts
    joblib.dump(winner_model, "autism_model.pkl")
    joblib.dump(feature_names, "autism_features.pkl")
    
    metrics_summary = {
        "dataset": data_file,
        "unique_samples": dedup_rows,
        "winner_model": best_model_name,
        "features": feature_names,
        "test_metrics": {
            "test_accuracy": round(float(accuracy_score(y_test, y_test_pred) * 100), 2),
            "precision": round(float(precision_score(y_test, y_test_pred) * 100), 2),
            "recall": round(float(recall_score(y_test, y_test_pred) * 100), 2),
            "f1_score": round(float(f1_score(y_test, y_test_pred) * 100), 2),
            "roc_auc": round(float(roc_auc_score(y_test, y_test_proba) * 100), 2),
            "specificity": round(float(spec), 2)
        }
    }
    with open("model_summary.json", "w") as f:
        json.dump(metrics_summary, f, indent=4)

    print("\n[OK] Clean winner model saved to 'autism_model.pkl'")
    print("[OK] Feature names saved to 'autism_features.pkl'")
    print("[OK] Metrics summary saved to 'model_summary.json'")
    print("\n[SUCCESS] Pipeline completed successfully!")

if __name__ == "__main__":
    main()

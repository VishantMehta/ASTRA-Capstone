import json
import os
import warnings
import joblib
import numpy as np
import pandas as pd
import xgboost as xgb
from scipy.io import arff
from sklearn.ensemble import ExtraTreesClassifier, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import StratifiedKFold, cross_validate, train_test_split
from sklearn.neighbors import KNeighborsClassifier
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC

warnings.filterwarnings("ignore")

FEATURE_NAMES = [
    "A1", "A2", "A3", "A4", "A5", "A6", "A7", "A8", "A9", "A10",
    "Age", "Sex", "Jauundice", "Family_ASD",
]


def load_and_preprocess(data_file: str):
    if not os.path.exists(data_file):
        raise FileNotFoundError(f"Missing {data_file}")

    if data_file.lower().endswith(".arff"):
        data_arff, _ = arff.loadarff(data_file)
        df_raw = pd.DataFrame(data_arff)
        for col in df_raw.columns:
            if df_raw[col].dtype == object:
                df_raw[col] = df_raw[col].apply(
                    lambda x: x.decode("utf-8") if isinstance(x, bytes) else x
                )
    else:
        df_raw = pd.read_csv(data_file)

    df_raw.columns = df_raw.columns.str.strip()

    column_mapping = {
        "A1_Score": "A1", "A2_Score": "A2", "A3_Score": "A3", "A4_Score": "A4", "A5_Score": "A5",
        "A6_Score": "A6", "A7_Score": "A7", "A8_Score": "A8", "A9_Score": "A9", "A10_Score": "A10",
        "age": "Age",
        "gender": "Sex",
        "jundice": "Jauundice",
        "Jaundice": "Jauundice",
        "austim": "Family_ASD",
        "Family_mem_with_ASD": "Family_ASD",
        "Class/ASD": "Class",
        "Class/ASD Traits": "Class",
    }
    df_raw = df_raw.rename(columns=column_mapping)
    if "Age" not in df_raw.columns and "Age_Mons" in df_raw.columns:
        df_raw["Age"] = (pd.to_numeric(df_raw["Age_Mons"], errors="coerce") / 12.0).round(2)

    standard_columns = FEATURE_NAMES + ["Class"]
    df_raw = df_raw[standard_columns].copy()

    for col in [f"A{i}" for i in range(1, 11)]:
        df_raw[col] = pd.to_numeric(df_raw[col], errors="coerce")
    df_raw["Age"] = pd.to_numeric(df_raw["Age"], errors="coerce")
    df_raw = df_raw.dropna(subset=[f"A{i}" for i in range(1, 11)] + ["Age"]).copy()
    for col in [f"A{i}" for i in range(1, 11)]:
        df_raw[col] = df_raw[col].astype(int)

    df = df_raw.drop_duplicates().copy().reset_index(drop=True)

    X = df.drop(columns=["Class"]).copy()
    X["Sex"] = X["Sex"].astype(str).str.lower().str.strip().map({"m": 1, "f": 0, "1": 1, "0": 0}).fillna(1).astype(int)
    X["Jauundice"] = X["Jauundice"].astype(str).str.lower().str.strip().map({"yes": 1, "no": 0, "1": 1, "0": 0}).fillna(0).astype(int)
    X["Family_ASD"] = X["Family_ASD"].astype(str).str.lower().str.strip().map({"yes": 1, "no": 0, "1": 1, "0": 0}).fillna(0).astype(int)

    y = (df["Class"].astype(str).str.strip().str.upper() == "YES").astype(int)
    return X, y, len(df)


def train_and_save(data_file: str, model_out: str, report_out: str):
    X, y, unique_samples = load_and_preprocess(data_file)
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.3, stratify=y, random_state=42
    )

    models = {
        "XGBoost Classifier": xgb.XGBClassifier(
            n_estimators=100, max_depth=3, learning_rate=0.05, eval_metric="logloss", random_state=42
        ),
        "Random Forest (Balanced)": RandomForestClassifier(
            n_estimators=100, max_depth=5, min_samples_leaf=4, random_state=42, class_weight="balanced"
        ),
        "Support Vector Machine (SVM)": Pipeline(
            [("scaler", StandardScaler()), ("clf", SVC(probability=True, C=1.0, kernel="rbf", random_state=42))]
        ),
        "Logistic Regression": Pipeline(
            [("scaler", StandardScaler()), ("clf", LogisticRegression(C=1.0, max_iter=1000, random_state=42))]
        ),
        "K-Nearest Neighbors (KNN)": Pipeline(
            [("scaler", StandardScaler()), ("clf", KNeighborsClassifier(n_neighbors=5))]
        ),
        "Extra Trees": ExtraTreesClassifier(
            n_estimators=100, max_depth=5, min_samples_leaf=4, random_state=42, class_weight="balanced"
        ),
    }

    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    best_model_name = None
    best_val_recall = -1.0
    trained_models = {}

    for name, model in models.items():
        cv_scores = cross_validate(
            model, X_train, y_train, cv=cv,
            scoring=["accuracy", "precision", "recall", "f1", "roc_auc"],
            n_jobs=1,
        )
        val_rec = float(np.mean(cv_scores["test_recall"]) * 100)
        model.fit(X_train, y_train)
        trained_models[name] = model

        if val_rec > best_val_recall:
            best_val_recall = val_rec
            best_model_name = name

    winner = trained_models[best_model_name]
    y_pred = winner.predict(X_test)
    y_proba = winner.predict_proba(X_test)[:, 1] if hasattr(winner, "predict_proba") else y_pred
    tn, fp, fn, tp = confusion_matrix(y_test, y_pred).ravel()
    spec = (tn / (tn + fp)) * 100 if (tn + fp) > 0 else 0.0

    os.makedirs(os.path.dirname(model_out), exist_ok=True)
    joblib.dump(winner, model_out)

    report = {
        "dataset": data_file,
        "unique_samples": unique_samples,
        "winner_model": best_model_name,
        "selection_metric": "5-fold CV Recall",
        "cv_recall": round(best_val_recall, 2),
        "features": FEATURE_NAMES,
        "test_metrics": {
            "test_accuracy": round(float(accuracy_score(y_test, y_pred) * 100), 2),
            "precision": round(float(precision_score(y_test, y_pred, zero_division=0) * 100), 2),
            "recall": round(float(recall_score(y_test, y_pred, zero_division=0) * 100), 2),
            "f1_score": round(float(f1_score(y_test, y_pred, zero_division=0) * 100), 2),
            "roc_auc": round(float(roc_auc_score(y_test, y_proba) * 100), 2),
            "specificity": round(float(spec), 2),
        },
    }
    with open(report_out, "w") as f:
        json.dump(report, f, indent=4)

    print(f"[{data_file}] Winner (5-fold CV Recall): {best_model_name} ({best_val_recall:.2f}%)")
    print(f"Saved model -> {model_out} | report -> {report_out}")

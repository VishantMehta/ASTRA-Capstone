"""Shared data loading, encoding, model selection and evaluation for both age groups.

Split and features follow the earlier train.py: drop rows without age, deduplicate,
stratified 70/30 split with random_state=42. The test set is used once, for reporting.
"""
import csv
import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV, calibration_curve
from sklearn.ensemble import ExtraTreesClassifier, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (accuracy_score, brier_score_loss, confusion_matrix, f1_score,
                             precision_score, recall_score, roc_auc_score)
from sklearn.model_selection import StratifiedKFold, cross_val_predict, train_test_split
from sklearn.neighbors import KNeighborsClassifier
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC

ROOT = Path(__file__).resolve().parent.parent
ITEMS = [f"A{i}" for i in range(1, 11)]
FEATURES = ITEMS + ["Age", "Sex", "Jaundice", "Family_ASD"]


def load_arff(path):
    names, rows, in_data = [], [], False
    with open(path, encoding="utf-8") as handle:
        for line in handle:
            line = line.strip()
            if not line or line.startswith("%"):
                continue
            if in_data:
                rows.append(next(csv.reader([line], quotechar="'")))
            elif line.lower().startswith("@attribute"):
                names.append(line.split()[1])
            elif line.lower() == "@data":
                in_data = True
    return pd.DataFrame(rows, columns=names)


def prepare(raw):
    """ethnicity, country, relation, used_app_before, age_desc and result are not used."""
    df = pd.DataFrame({f"A{i}": raw[f"A{i}_Score"].astype(int) for i in range(1, 11)})
    df["Age"] = pd.to_numeric(raw["age"], errors="coerce")
    df["Sex"] = raw["gender"].map({"m": 1, "f": 0})
    df["Jaundice"] = raw["jundice"].map({"yes": 1, "no": 0})
    df["Family_ASD"] = raw["austim"].map({"yes": 1, "no": 0})
    df["Class"] = raw["Class/ASD"].map({"YES": 1, "NO": 0})
    df = df.dropna().drop_duplicates().reset_index(drop=True)
    return df[FEATURES], df["Class"].astype(int)


def candidates():
    def scaled(model):
        return Pipeline([("scaler", StandardScaler()), ("clf", model)])

    return {
        "Logistic Regression": scaled(LogisticRegression(max_iter=1000)),
        "SVM (RBF)": scaled(SVC(probability=True, random_state=42)),
        "K-Nearest Neighbors": scaled(KNeighborsClassifier(n_neighbors=11)),
        "Random Forest": scaled(RandomForestClassifier(n_estimators=200, max_depth=5, min_samples_leaf=4,
                                                       class_weight="balanced", random_state=42)),
        "Extra Trees": scaled(ExtraTreesClassifier(n_estimators=200, max_depth=5, min_samples_leaf=4,
                                                   class_weight="balanced", random_state=42)),
    }


def scores(y, proba, threshold=0.5):
    pred = (proba >= threshold).astype(int)
    tn, fp, fn, tp = confusion_matrix(y, pred, labels=[0, 1]).ravel()
    return {
        "accuracy": accuracy_score(y, pred),
        "precision": precision_score(y, pred, zero_division=0),
        "recall": recall_score(y, pred, zero_division=0),
        "specificity": tn / (tn + fp),
        "f1": f1_score(y, pred, zero_division=0),
        "roc_auc": roc_auc_score(y, proba),
        "brier": brier_score_loss(y, proba),
        "confusion_matrix": [[int(tn), int(fp)], [int(fn), int(tp)]],
    }


def rounded(result):
    return {k: v if k == "confusion_matrix" else round(float(v), 3) for k, v in result.items()}


def train(group, dataset, age_range):
    X, y = prepare(load_arff(ROOT / dataset))
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.3, stratify=y, random_state=42)
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)

    def out_of_fold(model):
        return cross_val_predict(model, X_train, y_train, cv=cv, method="predict_proba")[:, 1]

    # Every choice below uses training data only.
    comparison = {}
    for name, model in candidates().items():
        comparison[name] = scores(y_train, out_of_fold(model))
        calibrated = CalibratedClassifierCV(candidates()[name], method="sigmoid", cv=5)
        comparison[name + " + sigmoid calibration"] = scores(y_train, out_of_fold(calibrated))

    # Lowest cross-validated Brier score: rewards both ranking and honest probabilities.
    best = min(comparison, key=lambda n: comparison[n]["brier"])
    model = candidates()[best.replace(" + sigmoid calibration", "")]
    if best.endswith("calibration"):
        model = CalibratedClassifierCV(model, method="sigmoid", cv=5)

    oof = out_of_fold(model)
    thresholds = {f"{t:.2f}": rounded(scores(y_train, oof, t)) for t in (0.3, 0.4, 0.5, 0.6, 0.7)}
    # Show a number only if it beats always predicting the class proportion.
    baseline_brier = float(y_train.mean() * (1 - y_train.mean()))
    show_score = comparison[best]["brier"] < baseline_brier

    model.fit(X_train, y_train)
    test_proba = model.predict_proba(X_test)[:, list(model.classes_).index(1)]
    frac, mean_pred = calibration_curve(y_test, test_proba, n_bins=4)

    report = {
        "group": group,
        "dataset": dataset,
        "samples_after_cleaning": len(X),
        "train_size": len(X_train),
        "test_size": len(X_test),
        "class_counts": {str(k): int(v) for k, v in y.value_counts().items()},
        "selected_model": best,
        "threshold": 0.5,
        "show_score": bool(show_score),
        "baseline_brier": round(baseline_brier, 3),
        "cross_validation": {n: rounded(s) for n, s in comparison.items()},
        "threshold_analysis_train_oof": thresholds,
        "test": rounded(scores(y_test, test_proba)),
        "test_calibration_curve": {"predicted": mean_pred.round(3).tolist(), "observed": frac.round(3).tolist()},
    }

    joblib.dump({"model": model, "features": FEATURES, "threshold": 0.5, "show_score": bool(show_score),
                 "age_range": age_range}, ROOT / "models" / f"{group}_model.pkl")
    (ROOT / "models" / f"{group}_report.json").write_text(json.dumps(report, indent=2))

    print(f"{group}: {len(X)} rows, train {len(X_train)}, test {len(X_test)}")
    print(f"  selected: {best} (show score: {show_score})")
    print(f"  cross-validation: {rounded(comparison[best])}")
    print(f"  test: {report['test']}")

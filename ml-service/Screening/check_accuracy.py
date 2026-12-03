import pandas as pd
import joblib
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, confusion_matrix, accuracy_score, precision_score, recall_score, f1_score, roc_auc_score

# 1. Load Deduplicated Dataset (Age 4-11)
df_raw = pd.read_csv("Autism_Data_Children.csv")
df_raw['Age'] = pd.to_numeric(df_raw['Age'], errors='coerce')
df = df_raw[(df_raw['Age'] >= 4) & (df_raw['Age'] <= 11)].drop_duplicates().reset_index(drop=True)
X = df.drop(columns=['Class']).copy()

# Preprocessing
X['Sex'] = X['Sex'].astype(str).str.lower().str.strip().map({'m': 1, 'f': 0, '1': 1, '0': 0}).fillna(1).astype(int)
X['Jauundice'] = X['Jauundice'].astype(str).str.lower().str.strip().map({'yes': 1, 'no': 0, '1': 1, '0': 0}).fillna(0).astype(int)
X['Family_ASD'] = X['Family_ASD'].astype(str).str.lower().str.strip().map({'yes': 1, 'no': 0, '1': 1, '0': 0}).fillna(0).astype(int)
y = (df['Class'].astype(str).str.strip().str.upper() == 'YES').astype(int)

# 2. Split with fixed random state to evaluate on the exact untouched holdout test set
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, stratify=y, random_state=42
)

# 3. Load Trained Model
model = joblib.load("autism_model.pkl")
feature_names = joblib.load("autism_features.pkl")

# Reorder columns
X_test = X_test[feature_names]

# 4. Predict
y_pred = model.predict(X_test)
y_proba = model.predict_proba(X_test)[:, 1]

acc = accuracy_score(y_test, y_pred) * 100
prec = precision_score(y_test, y_pred) * 100
rec = recall_score(y_test, y_pred) * 100
f1 = f1_score(y_test, y_pred) * 100
auc = roc_auc_score(y_test, y_proba) * 100
cm = confusion_matrix(y_test, y_pred)
tn, fp, fn, tp = cm.ravel()
spec = (tn / (tn + fp)) * 100
npv = (tn / (tn + fn)) * 100

print("=" * 65)
print(f"     HOLDOUT TEST SET EVALUATION ({len(X_test)} UNSEEN UNIQUE SAMPLES)     ")
print("=" * 65)
print(f"Test Accuracy:           {acc:.2f}%")
print(f"Sensitivity / Recall:    {rec:.2f}% ({tp}/{tp+fn} ASD Cases Caught)")
print(f"Specificity:             {spec:.2f}% ({tn}/{tn+fp} Non-ASD Correct)")
print(f"Precision:               {prec:.2f}%")
print(f"Negative Pred Value:     {npv:.2f}%")
print(f"F1-Score:                {f1:.2f}%")
print(f"ROC-AUC:                 {auc:.2f}%")

print("\nDetailed Classification Report:")
print(classification_report(y_test, y_pred, target_names=['No Autism', 'Autism Detected']))

print("Confusion Matrix:")
print(f"  True Negatives (TN):   {tn} (Correctly classified No-ASD)")
print(f"  False Positives (FP):  {fp} (False alarms)")
print(f"  False Negatives (FN):  {fn} (Missed ASD cases)")
print(f"  True Positives (TP):   {tp} (Correctly detected ASD)")

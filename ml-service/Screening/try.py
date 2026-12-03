import pandas as pd
import joblib
import os

MODEL_FILE = "autism_model.pkl"
FEATURES_FILE = "autism_features.pkl"

if not os.path.exists(MODEL_FILE) or not os.path.exists(FEATURES_FILE):
    raise FileNotFoundError("Model artifacts not found! Run 'python train.py' first.")

model = joblib.load(MODEL_FILE)
feature_columns = joblib.load(FEATURES_FILE)

print("Loaded Model:", type(model).__name__)
print("Required Features:", feature_columns)

def predict_autism(age, sex, jaundice, family_asd, a_values):
    """
    Pure Machine Learning binary prediction without rules.
    """
    data_dict = {}
    for i, val in enumerate(a_values, start=1):
        data_dict[f"A{i}"] = [int(val)]

    data_dict["Age"] = [float(age)]
    data_dict["Sex"] = [1 if str(sex).lower() in ["male", "m", "1"] else 0]
    data_dict["Jauundice"] = [1 if str(jaundice).lower() in ["yes", "y", "1"] else 0]
    data_dict["Family_ASD"] = [1 if str(family_asd).lower() in ["yes", "y", "1"] else 0]

    input_df = pd.DataFrame(data_dict)
    input_df = input_df.reindex(columns=feature_columns, fill_value=0)

    proba = model.predict_proba(input_df)[0][1]
    label = "Autism Detected" if proba >= 0.50 else "No Autism Detected"
    confidence = round(float(proba if proba >= 0.50 else (1.0 - proba)) * 100, 2)
    risk_score = round(float(proba * 100), 2)

    return {
        "screening_assessment": label,
        "asd_risk_probability": f"{risk_score}%",
        "model_confidence": f"{confidence}%"
    }

if __name__ == "__main__":
    print("\n--- Test Case 1: High Behavioral Indicators ---")
    res1 = predict_autism(age=6, sex="Male", jaundice="Yes", family_asd="Yes", a_values=[1, 1, 1, 1, 1, 1, 1, 1, 0, 1])
    print(res1)

    print("\n--- Test Case 2: Low Behavioral Indicators ---")
    res2 = predict_autism(age=5, sex="Female", jaundice="No", family_asd="No", a_values=[0, 0, 0, 0, 0, 0, 0, 0, 1, 0])
    print(res2)

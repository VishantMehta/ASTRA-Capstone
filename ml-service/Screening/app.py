import json
import os
import joblib
import pandas as pd
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

FEATURE_NAMES = [
    "A1", "A2", "A3", "A4", "A5", "A6", "A7", "A8", "A9", "A10",
    "Age", "Sex", "Jauundice", "Family_ASD",
]

QUESTIONS = {
    "child": [
        "S/he often notices small sounds when others do not",
        "S/he usually concentrates more on the whole picture, rather than the small details",
        "In a social group, s/he can easily keep track of several different people’s conversations",
        "S/he finds it easy to go back and forth between different activities",
        "S/he doesn’t know how to keep a conversation going with his/her peers",
        "S/he is good at social chit-chat",
        "When s/he is read a story, s/he finds it difficult to work out the character’s intentions or feelings",
        "When s/he was in preschool, s/he used to enjoy playing games involving pretending with other children",
        "S/he finds it easy to work out what someone is thinking or feeling just by looking at their face",
        "S/he finds it hard to make new friends",
    ],
    "adolescent": [
        "S/he notices patterns in things all the time",
        "S/he usually concentrates more on the whole picture, rather than the small details",
        "In a social group, s/he can easily keep track of several different people’s conversations",
        "If there is an interruption, s/he can switch back to what s/he was doing very quickly",
        "S/he frequently finds that s/he doesn’t know how to keep a conversation going",
        "S/he is good at social chit-chat",
        "When s/he was younger, s/he used to enjoy playing games involving pretending with other children",
        "S/he finds it difficult to imagine what it would be like to be someone else",
        "S/he finds social situations easy",
        "S/he finds it hard to make new friends",
    ],
}

# Standard AQ-10 scoring: 1 point for Agree on items 1, 5, 7, 10 (child) / 1, 5, 8, 10 (adolescent)
# and 1 point for Disagree on reverse-scored items.
# Here the UI sends 0 or 1 directly for each A1-A10 item, or we can map Agree/Disagree in JS.
MODELS = {}
REPORTS = {}


def load_artifacts():
    for group in ("child", "adolescent"):
        model_path = os.path.join("models", f"{group}_model.pkl")
        report_path = os.path.join("models", f"{group}_report.json")
        if os.path.exists(model_path):
            MODELS[group] = joblib.load(model_path)
        if os.path.exists(report_path):
            with open(report_path, "r") as f:
                REPORTS[group] = json.load(f)


def get_risk_band(prob: float) -> str:
    if prob < 0.35:
        return "Low"
    if prob < 0.70:
        return "Moderate"
    return "High"


@app.route("/")
def index():
    return render_template("index.html", questions=QUESTIONS)


@app.route("/api/questions/<group>", methods=["GET"])
def get_questions(group):
    if group not in QUESTIONS:
        return jsonify({"error": "Invalid group. Choose 'child' or 'adolescent'."}), 400
    return jsonify({"group": group, "questions": QUESTIONS[group]})


@app.route("/predict", methods=["POST"])
def predict():
    if not MODELS:
        load_artifacts()

    data = request.get_json(force=True)
    group = data.get("group", "child").lower()
    if group not in MODELS:
        return jsonify({"error": f"Model for '{group}' is not loaded."}), 400

    try:
        age = int(data["Age"])
        if group == "child" and not (4 <= age <= 11):
            return jsonify({"error": "Child age must be an integer between 4 and 11."}), 400
        if group == "adolescent" and not (12 <= age <= 16):
            return jsonify({"error": "Adolescent age must be an integer between 12 and 16."}), 400
        row = {
            **{f"A{i}": int(data[f"A{i}"]) for i in range(1, 11)},
            "Age": age,
            "Sex": int(data["Sex"]),
            "Jauundice": int(data["Jauundice"]),
            "Family_ASD": int(data["Family_ASD"]),
        }
    except (KeyError, ValueError, TypeError) as exc:
        return jsonify({"error": f"Invalid input: {exc}"}), 400

    df_input = pd.DataFrame([row], columns=FEATURE_NAMES)
    model = MODELS[group]
    if hasattr(model, "predict_proba"):
        prob = float(model.predict_proba(df_input)[0][1])
    else:
        prob = float(model.predict(df_input)[0])

    band = get_risk_band(prob)
    aq10_score = sum(row[f"A{i}"] for i in range(1, 11))

    return jsonify({
        "group": group,
        "probability": round(prob * 100, 2),
        "risk_band": band,
        "prediction": "ASD Traits Likely" if prob >= 0.5 else "ASD Traits Unlikely",
        "aq10_score": aq10_score,
    })


if __name__ == "__main__":
    load_artifacts()
    app.run(debug=True, port=5000)

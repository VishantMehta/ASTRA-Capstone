"""ASTRA screening app. Loads one trained model per age group; stores no answers."""
from pathlib import Path

import joblib
import pandas as pd
from flask import Flask, jsonify, render_template, request

BASE = Path(__file__).resolve().parent
MODELS = {g: joblib.load(BASE / "models" / f"{g}_model.pkl") for g in ("child", "adolescent")}

# AQ-10 wording, verbatim from the questionnaire sheets.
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

CHOICES = ["Yes", "No"]  # Yes = agree with the statement, No = disagree

# The datasets store each item as the AQ-10 item code (0/1), not as yes/no.
# These are the items where "Yes" is coded 1; for all others "No" is coded 1.
# This only encodes inputs. The result always comes from the trained model.
AGREE_CODED = {"child": {1, 5, 7, 10}, "adolescent": {1, 5, 8, 10}}


def encode(group, answers):
    return [int((choice == 0) == (number in AGREE_CODED[group])) for number, choice in enumerate(answers, 1)]


app = Flask(__name__)


@app.get("/")
def index():
    config = {g: {"questions": QUESTIONS[g], "ages": MODELS[g]["age_range"]} for g in MODELS}
    return render_template("index.html", config={"groups": config, "choices": CHOICES})


@app.post("/api/predict")
def predict():
    data = request.get_json(silent=True)
    if not isinstance(data, dict) or data.get("group") not in ("child", "adolescent"):
        return jsonify(error="Choose child or adolescent screening."), 400
    group = data["group"]
    bundle = MODELS[group]
    low, high = bundle["age_range"]

    age, answers = data.get("age"), data.get("answers")
    if type(age) is not int or not low <= age <= high:
        return jsonify(error=f"Age must be a whole number from {low} to {high}."), 400
    if (not isinstance(answers, list) or len(answers) != 10
            or any(type(a) is not int or a not in range(len(CHOICES)) for a in answers)):
        return jsonify(error="Please answer all 10 questions."), 400
    if any(type(data.get(k)) is not int or data[k] not in (0, 1) for k in ("sex", "jaundice", "family")):
        return jsonify(error="Please complete all the details."), 400

    row = encode(group, answers) + [age, data["sex"], data["jaundice"], data["family"]]
    frame = pd.DataFrame([row], columns=bundle["features"])
    model = bundle["model"]
    proba = float(model.predict_proba(frame)[0][list(model.classes_).index(1)])
    predicted = int(proba >= bundle["threshold"])
    return jsonify(
        group=group,
        predicted_class=predicted,
        outcome="Positive" if predicted else "Negative",
        score=round(proba * 100, 1) if bundle["show_score"] else None,
    )


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000)

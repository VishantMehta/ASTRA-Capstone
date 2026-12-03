from flask import Flask, request, render_template_string, redirect, url_for
import pandas as pd
import joblib
import os

app = Flask(__name__)

# ----------------- MODEL LOAD -----------------
MODEL_FILE = "autism_model.pkl"
FEATURES_FILE = "autism_features.pkl"

model = None
feature_columns = None
model_loaded = False
model_load_error = None

if os.path.exists(MODEL_FILE) and os.path.exists(FEATURES_FILE):
    try:
        model = joblib.load(MODEL_FILE)
        feature_columns = joblib.load(FEATURES_FILE)
        model_loaded = True
        print("[OK] Autism ML model and features loaded successfully.")
    except Exception as e:
        model_load_error = str(e)
        print(f"[ERROR] Loading model: {model_load_error}")
else:
    model_load_error = "Trained ML model not found. Please run 'python train.py' first."
    print(f"[WARNING] {model_load_error}")

# ----------------- 10 SCREENING QUESTIONS (AQ-10) -----------------
QUESTIONS = [
    "Does the child avoid eye contact or seem not to look at people's faces?",
    "Does the child struggle with social communication (difficulty interacting or talking with others)?",
    "Does the child prefer to play alone rather than with peers?",
    "Is the child unusually sensitive to sounds, textures, lights or smells?",
    "Does the child find it hard to understand others' feelings or intentions?",
    "Does the child display repetitive movements or behaviors (e.g., hand flapping)?",
    "Does the child have difficulty with changes in routine or unexpected events?",
    "Is the child less responsive when their name is called?",
    "Does the child avoid physical affection or seem uninterested in hugs?",
    "Has the child shown delays in speech or language development?"
]

# ----------------- PURE ML PREDICTION (NO RULE-BASED LOGIC) -----------------
def predict_with_model(age, sex, jaundice, family_asd, a_values):
    """
    Pure Machine Learning inference using the winner trained model.
    Zero rule-based or heuristic fallbacks are used.
    """
    if not model_loaded:
        raise RuntimeError("ML model is not loaded. Please run 'python train.py' first.")

    data_dict = {}
    for i, val in enumerate(a_values, start=1):
        data_dict[f"A{i}"] = [int(val)]

    data_dict["Age"] = [float(age)]
    data_dict["Sex"] = [1 if sex.lower() in ["male", "m"] else 0]
    data_dict["Jauundice"] = [1 if jaundice.lower() in ["yes", "y", "1"] else 0]
    data_dict["Family_ASD"] = [1 if family_asd.lower() in ["yes", "y", "1"] else 0]

    input_df = pd.DataFrame(data_dict)
    input_df = input_df.reindex(columns=feature_columns, fill_value=0)

    # Predict probability of ASD (Class=1)
    proba = model.predict_proba(input_df)[0][1]
    
    # Binary Classification (Threshold = 0.50)
    if proba >= 0.50:
        label = "Autism Detected"
    else:
        label = "No Autism Detected"

    confidence = round(float(proba if proba >= 0.50 else (1.0 - proba)) * 100, 1)
    risk_score = round(float(proba * 100), 1)

    return label, risk_score, confidence


# ----------------- PARENT TIPS -----------------
def get_tips(category):
    if category == "No Autism Detected":
        return [
            "Encourage daily outdoor play and social activities with peers.",
            "Foster shared reading, active conversation, and storytelling habits.",
            "Maintain a consistent sleep routine and balanced nutrition.",
            "Limit excessive screen time to support organic social engagement.",
            "Continue regular pediatric developmental assessments as standard."
        ]
    else:  # Autism Detected
        return [
            "Consult a licensed pediatrician or child developmental specialist for a comprehensive clinical evaluation.",
            "Explore early intervention therapies (speech, occupational, or behavioral support).",
            "Establish predictable daily schedules and visual routines to provide structure.",
            "Practice patient, clear, and positive communication strategies.",
            "Connect with certified autism support networks for parent guidance and evidence-based resources."
        ]


# ----------------- RESULT PAGE TEMPLATE -----------------
RESULT_PAGE = """
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Screening Result - {{ name }}</title>
    <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-gradient-to-br from-slate-100 via-blue-50 to-indigo-100 min-h-screen flex items-center justify-center p-4">

    <div class="max-w-2xl w-full bg-white rounded-3xl shadow-2xl p-8 sm:p-10 border border-gray-100">
        
        <!-- Header -->
        <div class="text-center mb-6">
            <h1 class="text-3xl font-extrabold text-gray-800">Autism Screening Result</h1>
            <p class="text-gray-500 mt-1">AI Machine Learning Screening Analysis for <span class="font-semibold text-blue-600">{{ name }}</span></p>
        </div>

        <!-- Result Box -->
        <div class="p-6 rounded-2xl text-center mb-8 border-2 {{ 'bg-red-50 border-red-200 text-red-800' if result == 'Autism Detected' else 'bg-green-50 border-green-200 text-green-800' }}">
            <span class="text-xs uppercase tracking-widest font-bold px-3 py-1 rounded-full {{ 'bg-red-200 text-red-900' if result == 'Autism Detected' else 'bg-green-200 text-green-900' }}">
                Screening Assessment Outcome
            </span>
            <h2 class="text-3xl font-black mt-3 mb-2">{{ result }}</h2>
            <p class="text-sm {{ 'text-red-700' if result == 'Autism Detected' else 'text-green-700' }}">
                Estimated ASD Probability Score: <span class="font-bold text-lg">{{ risk_score }}%</span> 
                (Model Confidence: {{ confidence }}%)
            </p>
        </div>

        <!-- Clinical Details Summary -->
        <div class="bg-gray-50 rounded-2xl p-5 mb-6 border border-gray-200">
            <h3 class="text-sm font-bold text-gray-700 uppercase tracking-wider mb-3">Submitted Screening Profile</h3>
            <div class="grid grid-cols-2 gap-3 text-sm text-gray-600">
                <div><span class="font-semibold">Age:</span> {{ age }} years</div>
                <div><span class="font-semibold">Biological Sex:</span> {{ sex }}</div>
                <div><span class="font-semibold">Born with Jaundice:</span> {{ jaundice }}</div>
                <div><span class="font-semibold">Family ASD History:</span> {{ family_asd }}</div>
            </div>
        </div>

        <!-- Actionable Recommendations -->
        <div class="mb-8">
            <h3 class="text-lg font-bold text-gray-800 mb-3 flex items-center">
                <span>Recommendations for Parents & Caregivers</span>
            </h3>
            <ul class="space-y-2.5 text-gray-700 text-sm">
                {% for tip in tips %}
                <li class="flex items-start">
                    <span class="inline-block w-2 h-2 mt-1.5 mr-3 rounded-full bg-blue-500 flex-shrink-0"></span>
                    <span>{{ tip }}</span>
                </li>
                {% endfor %}
            </ul>
        </div>

        <!-- Disclaimer -->
        <p class="text-xs text-gray-400 text-center mb-6 leading-relaxed">
            Disclaimer: This AI screening model evaluates statistical patterns based on behavioral questionnaires and is designed solely for early research and risk screening. It is not a clinical medical diagnosis. Please consult a licensed medical specialist for official clinical assessments.
        </p>

        <!-- Navigation -->
        <div class="flex justify-center space-x-4">
            <a href="{{ url_for('autism_predictor') }}" class="w-full text-center bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-6 rounded-xl transition duration-200 shadow-md">
                Start New Screening
            </a>
        </div>
    </div>

</body>
</html>
"""


# ----------------- FORM PAGE TEMPLATE -----------------
FORM_PAGE = """
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>AI Autism Screening Assessment</title>
    <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-gradient-to-br from-slate-100 via-blue-50 to-indigo-100 min-h-screen py-10 px-4 font-sans">

<div class="max-w-3xl mx-auto bg-white p-8 sm:p-10 rounded-3xl shadow-2xl border border-gray-100">
    
    <div class="text-center mb-8">
        <h1 class="text-3xl sm:text-4xl font-black text-gray-900 tracking-tight">Autism Risk Screening</h1>
        <p class="text-gray-600 mt-2 text-sm sm:text-base">
            Powered by trained Machine Learning models on validated behavioral screening datasets. Pure ML classification without heuristic rules.
        </p>
    </div>

    {% if error %}
    <div class="bg-red-50 border border-red-300 text-red-800 p-4 rounded-xl mb-6 text-sm font-semibold">
        {{ error }}
    </div>
    {% endif %}

    <form method="POST" class="space-y-6">
        
        <!-- Child Details -->
        <div class="bg-blue-50/50 p-6 rounded-2xl border border-blue-100 space-y-4">
            <h2 class="text-base font-bold text-blue-900 uppercase tracking-wider">1. Child & Clinical Information</h2>
            
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                    <label class="block text-sm font-semibold text-gray-700 mb-1">Child's Name</label>
                    <input type="text" name="name" required placeholder="e.g., Alex Johnson" 
                           class="w-full p-3 bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none text-sm">
                </div>

                <div>
                    <label class="block text-sm font-semibold text-gray-700 mb-1">Age (1–19 years)</label>
                    <input type="number" name="age" min="1" max="19" step="1" required placeholder="e.g., 6" 
                           class="w-full p-3 bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none text-sm">
                </div>

                <div>
                    <label class="block text-sm font-semibold text-gray-700 mb-1">Biological Sex</label>
                    <select name="sex" required class="w-full p-3 bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none text-sm">
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                    </select>
                </div>

                <div>
                    <label class="block text-sm font-semibold text-gray-700 mb-1">Born with Jaundice?</label>
                    <select name="jaundice" required class="w-full p-3 bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none text-sm">
                        <option value="No">No</option>
                        <option value="Yes">Yes</option>
                    </select>
                </div>

                <div class="sm:col-span-2">
                    <label class="block text-sm font-semibold text-gray-700 mb-1">Family History of ASD (Autism Spectrum Disorder)?</label>
                    <select name="family_asd" required class="w-full p-3 bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none text-sm">
                        <option value="No">No</option>
                        <option value="Yes">Yes</option>
                    </select>
                </div>
            </div>
        </div>

        <!-- 10 Screening Behavioral Questions -->
        <div class="space-y-4">
            <h2 class="text-base font-bold text-gray-800 uppercase tracking-wider">2. Behavioral Screening Questions (AQ-10 Items)</h2>
            
            {% for q in questions %}
            <div class="p-4 bg-gray-50 hover:bg-blue-50/40 rounded-2xl border border-gray-200 transition">
                <p class="text-sm font-medium text-gray-800 mb-3"><span class="font-bold text-blue-600">Q{{ loop.index }}.</span> {{ q }}</p>
                <div class="flex space-x-6">
                    <label class="flex items-center space-x-2 cursor-pointer text-sm font-semibold text-gray-700">
                        <input type="radio" name="A{{ loop.index }}" value="1" required class="w-4 h-4 text-blue-600 focus:ring-blue-500">
                        <span>Yes</span>
                    </label>
                    <label class="flex items-center space-x-2 cursor-pointer text-sm font-semibold text-gray-700">
                        <input type="radio" name="A{{ loop.index }}" value="0" required class="w-4 h-4 text-blue-600 focus:ring-blue-500">
                        <span>No</span>
                    </label>
                </div>
            </div>
            {% endfor %}
        </div>

        <!-- Submit Button -->
        <button type="submit" 
                class="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-extrabold py-4 rounded-2xl text-lg shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 transition duration-200">
            Run ML Screening Assessment
        </button>

    </form>
</div>

</body>
</html>
"""


# ----------------- ROUTES -----------------
@app.route("/", methods=["GET", "POST"])
def autism_predictor():
    error = None
    if request.method == "POST":
        try:
            name = request.form.get("name", "").strip()
            age_raw = request.form.get("age", "")
            sex = request.form.get("sex", "Male")
            jaundice = request.form.get("jaundice", "No")
            family_asd = request.form.get("family_asd", "No")
            a_values = [int(request.form.get(f"A{i}", 0)) for i in range(1, 11)]

            if not name:
                error = "Child's name is required."
                return render_template_string(FORM_PAGE, questions=QUESTIONS, error=error)

            if not age_raw:
                error = "Child's age is required."
                return render_template_string(FORM_PAGE, questions=QUESTIONS, error=error)

            age = float(age_raw)
            if age < 1 or age > 19:
                error = "Age must be between 1 and 19 years."
                return render_template_string(FORM_PAGE, questions=QUESTIONS, error=error)

            # Pure ML prediction (no rule-based fallback)
            label, risk_score, confidence = predict_with_model(age, sex, jaundice, family_asd, a_values)
            tips = get_tips(label)

            return render_template_string(
                RESULT_PAGE,
                name=name,
                age=int(age) if age.is_integer() else age,
                sex=sex,
                jaundice=jaundice,
                family_asd=family_asd,
                result=label,
                risk_score=risk_score,
                confidence=confidence,
                tips=tips
            )
        except Exception as e:
            error = f"Prediction Error: {str(e)}"

    return render_template_string(FORM_PAGE, questions=QUESTIONS, error=error)


if __name__ == "__main__":
    print("[INFO] Starting Autism Screening Server on http://localhost:5000")
    app.run(debug=True, port=5000)

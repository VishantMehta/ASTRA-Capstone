let currentGroup = "child";
let currentQuestionIdx = 0;
let answers = Array(10).fill(null);

const stepGroup = document.getElementById("step-group");
const stepDetails = document.getElementById("step-details");
const stepQuestions = document.getElementById("step-questions");
const stepResult = document.getElementById("step-result");

function showStep(stepEl) {
    [stepGroup, stepDetails, stepQuestions, stepResult].forEach((el) => el.classList.add("hidden"));
    stepEl.classList.remove("hidden");
}

document.querySelectorAll(".group-card").forEach((card) => {
    card.addEventListener("click", () => {
        currentGroup = card.dataset.group;
        const ageInput = document.getElementById("Age");
        if (currentGroup === "child") {
            document.getElementById("details-title").textContent = "Child screening: a few details first";
            document.getElementById("age-label").textContent = "Age (4–11 years)";
            ageInput.min = 4;
            ageInput.max = 11;
        } else {
            document.getElementById("details-title").textContent = "Adolescent screening: a few details first";
            document.getElementById("age-label").textContent = "Age (12–16 years)";
            ageInput.min = 12;
            ageInput.max = 16;
        }
        ageInput.value = "";
        showStep(stepDetails);
    });
});

document.getElementById("btn-back-group").addEventListener("click", () => {
    showStep(stepGroup);
});

document.getElementById("details-form").addEventListener("submit", (e) => {
    e.preventDefault();
    currentQuestionIdx = 0;
    answers = Array(10).fill(null);
    renderQuestion();
    showStep(stepQuestions);
});

function renderQuestion() {
    const questions = window.INITIAL_QUESTIONS[currentGroup];
    document.getElementById("q-counter").textContent = `Question ${currentQuestionIdx + 1} of 10`;
    const answeredCount = answers.filter((a) => a !== null).length;
    document.getElementById("q-answered").textContent = `${answeredCount} answered`;
    document.getElementById("progress-fill").style.width = `${((currentQuestionIdx + 1) / 10) * 100}%`;
    document.getElementById("question-text").textContent = questions[currentQuestionIdx];

    document.querySelectorAll(".yn-btn").forEach((btn) => {
        btn.classList.toggle("selected", answers[currentQuestionIdx] === parseInt(btn.dataset.val, 10));
    });

    document.getElementById("btn-prev-q").style.visibility = currentQuestionIdx === 0 ? "hidden" : "visible";
    const nextBtn = document.getElementById("btn-next-q");
    nextBtn.disabled = answers[currentQuestionIdx] === null;
    nextBtn.textContent = currentQuestionIdx === 9 ? "See Result →" : "Next →";
}

document.querySelectorAll(".yn-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
        answers[currentQuestionIdx] = parseInt(btn.dataset.val, 10);
        renderQuestion();
    });
});

document.getElementById("btn-prev-q").addEventListener("click", () => {
    if (currentQuestionIdx > 0) {
        currentQuestionIdx--;
        renderQuestion();
    }
});

document.getElementById("btn-next-q").addEventListener("click", async () => {
    if (currentQuestionIdx < 9) {
        currentQuestionIdx++;
        renderQuestion();
        return;
    }

    const payload = {
        group: currentGroup,
        Age: parseInt(document.getElementById("Age").value, 10),
        Sex: parseInt(document.getElementById("Sex").value, 10),
        Jauundice: parseInt(document.getElementById("Jauundice").value, 10),
        Family_ASD: parseInt(document.getElementById("Family_ASD").value, 10),
    };
    answers.forEach((val, idx) => {
        payload[`A${idx + 1}`] = val;
    });

    const res = await fetch("/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
        alert(data.error || "Prediction failed.");
        return;
    }

const BAND_TIPS = {
    Low: [
        "Responses indicate a low likelihood of autism-related traits at this time.",
        "Continue monitoring developmental milestones, social communication, and daily routines.",
        "If you still have specific concerns about behavior or learning, consider discussing them during a routine check-up."
    ],
    Moderate: [
        "Responses suggest some traits that may warrant closer observation.",
        "Keep a brief log of specific behaviors (e.g., social interactions, sensory sensitivities, or communication patterns).",
        "Consider sharing these observations with a trusted advisor, educator, or specialist for further guidance."
    ],
    High: [
        "Responses indicate a higher likelihood of autism-related traits and merit a formal evaluation.",
        "Schedule a comprehensive assessment with a qualified specialist (such as a developmental pediatrician, child psychologist, or neurologist).",
        "Bring a summary of these responses and examples of daily behaviors to help inform the professional evaluation."
    ]
};

document.getElementById("res-prob").textContent = `${data.probability}%`;
    const bandEl = document.getElementById("res-band");
    bandEl.textContent = data.risk_band;
    bandEl.className = `badge ${data.risk_band}`;
    document.getElementById("res-aq10").textContent = `${data.aq10_score} / 10`;
    document.getElementById("res-summary").textContent = data.prediction;

    const tipsList = document.getElementById("res-tips");
    tipsList.innerHTML = "";
    (BAND_TIPS[data.risk_band] || []).forEach((tip) => {
        const li = document.createElement("li");
        li.textContent = tip;
        tipsList.appendChild(li);
    });

    showStep(stepResult);
});

document.getElementById("btn-restart").addEventListener("click", () => {
    document.getElementById("details-form").reset();
    showStep(stepGroup);
});

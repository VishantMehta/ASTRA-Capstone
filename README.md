# ASTRA — Autism Spectrum Therapeutic & Resource Assistant

ASTRA is a full-stack web platform for preliminary autism screening, sensory-friendly practice activities, day-by-day progress tracking, and caregiver support resources.

> **Important Notice:** ASTRA is a preliminary screening and home-practice aid. It does not provide a medical or clinical diagnosis. Always consult a qualified pediatrician, child psychologist, or developmental specialist for formal evaluation.

---

## Project Structure

```text
.
├── backend/       # Node.js + Express + MongoDB REST API & ML proxy layer
├── frontend/      # React (Vite) + Redux Toolkit + Tailwind CSS + Recharts
└── ml-service/    # Python ML modules (Emotion Mirror, Air Canvas, Magic Drums, Screening)
```

---

## Tech Stack

- **Frontend (`frontend/`):** React 18, Vite, Redux Toolkit, Tailwind CSS v4, React Router v6, Recharts, Lucide React
- **Backend (`backend/`):** Node.js, Express.js, MongoDB + Mongoose, JWT Auth (`jsonwebtoken`), `bcryptjs`, `cors`, `dotenv`
- **ML Integration (`backend/services/mlService.js`):** Proxies requests to `PYTHON_ML_SERVICE_URL` with built-in offline fallbacks for all 4 endpoints:
  - `POST /api/ml/screener`
  - `POST /api/ml/emotion-mirror`
  - `POST /api/ml/magic-canvas`
  - `POST /api/ml/magic-drum`

---

## Local Setup (3 Terminals)

### Terminal 1 — Unified Python ML Service (`ml-service/`)
```bash
cd ml-service
python -m venv .venv
# Windows: .venv\Scripts\activate  |  macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --port 8000
```

### Terminal 2 — Express Backend (`backend/`)
```bash
cd backend
cp .env.example .env
npm install
npm run seed
npm run dev
```

### Terminal 3 — React Frontend (`frontend/`)
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`.

### Demo Caregiver Credentials
- **Email:** `caregiver@astra.demo`
- **Password:** `Password123!`

---

## Key Features

- **Caregiver Mode & Child Mode:** Persistent global toggle in the top bar. Child Mode switches to muted low-stimulation colors, disables all animations and transitions, uses a single-column layout with `56px+` button targets, and guards exit with a 2-step confirmation modal.
- **Preliminary Screener (`/screener`):** Step-by-step Q-CHAT-10 (`A1`–`A10`) questionnaire and background profile form.
- **Caregiver Dashboard (`/dashboard`):** Personalized daily module recommendations, Recharts day-by-day accuracy/duration and completed/skipped charts, streak tracking, and filterable session history.
- **Therapy Modules (`/therapy`):**
  - **Emotion Mirror (`/therapy/emotion-mirror`)**
  - **Magic Canvas (`/therapy/magic-canvas`)**
  - **Magic Drum (`/therapy/magic-drum`)**
- **Resource Hub (`/resources`):** Searchable, filterable directory of verified NGOs, child psychologists, and speech/occupational therapists.

# ASTRA — Multi-Session Handoff Document

## Section A: Original Core Requirements
- **Product:** ASTRA (Autism Spectrum Therapeutic & Resource Assistant) — an integrated full-stack platform for preliminary autism screening, interactive therapy activities, day-by-day progress tracking, and caregiver resources.
- **Folder Structure:** Uses the existing monorepo layout:
  - `frontend/` (React.js + Vite, Redux Toolkit, Tailwind CSS v4, React Router v6, Recharts, Lucide React)
  - `backend/` (Node.js, Express.js, MongoDB + Mongoose, JWT Auth, bcryptjs, CORS, dotenv)
  - `ml-service/` (Existing Python ML modules: `emotion_mirror_project`, `Air Canvas`, `Magic Drums`, `Screening`)
- **Design System (Caregiver Mode):** Flagship digital health restraint (Stripe/Linear/Apple Health). Warm Alabaster (`#FAF9F6`), Soft Sand (`#F3F1EC`), Pure White (`#FFFFFF`) cards with `1px solid #E5E7EB`, Deep Clinical Teal (`#1F6E66`) primary accent, Warm Terracotta (`#C86D51`) secondary accent, Soft Sage (`#E6F0EC`) positive state. Fonts: `Plus Jakarta Sans` (headings) + `Inter` (body).
- **Anti-AI-Slop Rules:** No purple/indigo gradients, no neon glows, no heavy glassmorphism, no generic 3D blobs. Ban AI cliché words and superficial `-ing` clauses. Include a clear non-diagnostic disclaimer on the Landing Page and Screener.
- **Global Child Mode:** Persistent toggle in Redux Toolkit + `localStorage` (`data-mode="child"`). Switches globally to Warm Cream (`#F4F1EA`), Muted Sage (`#DDE5D7`), Gentle Slate Blue (`#4A6B82`), Soft Charcoal (`#2C3539`), disables all animations/transitions (`animation: none !important; transition: none !important;`), enforces `56px` min button height, `18px+` base font, `1.75` line-height, linear single-column layout, and a 2-step safe exit modal.
- **User Flow:** `Landing Page (/)` -> `Preliminary Screener (/screener)` -> `Caregiver Dashboard (/dashboard)` -> `Therapy Modules (/therapy/*)` -> `Resource Hub (/resources)`.

## Section B: Completed Work (Stages 1 & 2)
### Stage 1
- **`backend/` initialized:** `package.json`, `config/db.js`, `models/User.js`, `models/ScreeningResult.js`, `models/TherapySession.js`, `models/Resource.js`, `seed.js`.
- **`frontend/` initialized:** `package.json`, `vite.config.js` (`/api` proxy), `index.html` (Google Fonts), `src/index.css` (Caregiver & Child Mode CSS variables), `src/store/` (`index.js`, `uiSlice.js`, `authSlice.js`), `src/main.jsx`, `src/App.jsx`.

### Stage 2
- **`backend/middleware/authMiddleware.js`:** `protect` and `optionalAuth` JWT middleware.
- **`backend/services/mlService.js`:** Proxies to `process.env.PYTHON_ML_SERVICE_URL` with 4s timeout and realistic fallback logic for all 4 AI models (`runScreenerModel`, `runEmotionMirrorModel`, `runMagicCanvasModel`, `runMagicDrumModel`).
- **`backend/routes/mlRoutes.js`:**
  - `POST /api/ml/screener` (evaluates Q-CHAT-10 + demographics, saves `ScreeningResult`, returns risk level & recommended modules)
  - `POST /api/ml/emotion-mirror`
  - `POST /api/ml/magic-canvas`
  - `POST /api/ml/magic-drum`
- **`backend/routes/authRoutes.js`:** `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`.
- **`backend/routes/screenerRoutes.js`:** `GET /api/screener/history`, `GET /api/screener/latest`.
- **`backend/routes/sessionRoutes.js`:** `POST /api/sessions`, `GET /api/sessions` (with `module` and `status` filters).
- **`backend/routes/dashboardRoutes.js`:** `GET /api/dashboard` returning latest screening, Personalized Learning Engine recommendations, day-by-day analytics (`dailySeries`, `streak`, `totalCompleted`, `avgAccuracy`), and recent sessions.
- **`backend/routes/resourceRoutes.js`:** `GET /api/resources` (filterable by `city`, `type`, `specialty`, `q`).
- **`backend/server.js`:** Express app wiring all routes + `/api/health` + MongoDB connection. All backend modules syntax-checked cleanly (`node -c`).

## Section C: Remaining Work
- **Stage 3:** Build the Landing Page (`/`), Auth pages (`/login`, `/register`), Global Navbar with Child Mode toggle + Safe Exit modal, and Preliminary Screener (`/screener`). Update `HANDOFF.md`.
- **Stage 4:** Build Caregiver Dashboard (`/dashboard`) with Personalized Learning Engine, Recharts day-by-day improvement graphs, and Session History table. Update `HANDOFF.md`.
- **Stage 5:** Build Therapy Modules (`/therapy/emotion-mirror`, `/therapy/magic-canvas`, `/therapy/magic-drum`), Resource Hub (`/resources`), `.env.example` files, and root `README.md`. Finalize `HANDOFF.md`.

## Section D: Next Session Continuation Prompt
> Read `HANDOFF.md`, verify existing files in `backend/` and `frontend/`, and execute **Stage 3**: Build the high-craft Landing Page (`/`), Auth pages (`/login`, `/register`), Global Navbar with Child Mode toggle + 2-step Safe Exit modal, and the Preliminary Screener (`/screener`), then update `HANDOFF.md`.

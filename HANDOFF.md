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

## Section B: Completed Work (Stages 1, 2 & 3)
### Stage 1
- `backend/`: `package.json`, `config/db.js`, `models/` (`User`, `ScreeningResult`, `TherapySession`, `Resource`), `seed.js`.
- `frontend/`: `package.json`, `vite.config.js`, `index.html`, `src/index.css`, `src/store/` (`index.js`, `uiSlice.js`, `authSlice.js`), `src/main.jsx`.

### Stage 2
- `backend/middleware/authMiddleware.js` (`protect`, `optionalAuth`).
- `backend/services/mlService.js` + `backend/routes/mlRoutes.js` (Python proxy via `PYTHON_ML_SERVICE_URL` + fallbacks for `screener`, `emotion-mirror`, `magic-canvas`, `magic-drum`).
- `backend/routes/` (`authRoutes.js`, `screenerRoutes.js`, `sessionRoutes.js`, `dashboardRoutes.js`, `resourceRoutes.js`), `backend/server.js`.

### Stage 3
- `frontend/src/utils/api.js` — Fetch wrapper attaching Bearer token and `/api` prefix.
- `frontend/src/components/Navbar.jsx` — Global navigation bar with Child Mode toggle, Caregiver/Child Mode adaptation, and 2-step Safe Exit confirmation modal.
- `frontend/src/pages/LandingPage.jsx` — Editorial hero, non-diagnostic notice, 4-step workflow (*Screen -> Practice -> Track -> Connect*), and 3 therapy module preview cards; linear single-column view in Child Mode.
- `frontend/src/pages/LoginPage.jsx` & `RegisterPage.jsx` — Caregiver sign-in (with Demo Caregiver fill button) and registration forms.
- `frontend/src/pages/ScreenerPage.jsx` — Step-by-step Q-CHAT-10 (`A1`–`A10`) + Age (1–19), Sex, Jaundice, Family ASD, submitting to `POST /api/ml/screener` and rendering a clear preliminary risk summary.
- `frontend/src/App.jsx` — Wired routes for `/`, `/login`, `/register`, `/screener`, and placeholders for Stages 4–5.

## Section C: Remaining Work
- **Stage 4:** Build Caregiver Dashboard (`/dashboard`) with Personalized Learning Engine, Recharts day-by-day improvement graphs, and Session History table. Update `HANDOFF.md`.
- **Stage 5:** Build Therapy Modules (`/therapy/emotion-mirror`, `/therapy/magic-canvas`, `/therapy/magic-drum`), Resource Hub (`/resources`), `.env.example` files, and root `README.md`. Finalize `HANDOFF.md`.

## Section D: Next Session Continuation Prompt
> Read `HANDOFF.md`, verify existing files in `backend/` and `frontend/`, and execute **Stage 4**: Build the Caregiver Dashboard (`/dashboard`) in `frontend/src/pages/DashboardPage.jsx` with the Personalized Learning Engine, Recharts day-by-day improvement graphs (accuracy/duration + completed/skipped + streak), Quick Launch in Child Mode, and Session History table, then update `HANDOFF.md`.

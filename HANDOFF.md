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

## Section B: Completed Work (All 5 Stages Complete)
### Stage 1
- `backend/`: `package.json`, `config/db.js`, `models/` (`User`, `ScreeningResult`, `TherapySession`, `Resource`), `seed.js`.
- `frontend/`: `package.json`, `vite.config.js`, `index.html`, `src/index.css`, `src/store/` (`index.js`, `uiSlice.js`, `authSlice.js`), `src/main.jsx`.

### Stage 2
- `backend/middleware/authMiddleware.js` (`protect`, `optionalAuth`).
- `backend/services/mlService.js` + `backend/routes/mlRoutes.js` (Python proxy via `PYTHON_ML_SERVICE_URL` + fallbacks for `screener`, `emotion-mirror`, `magic-canvas`, `magic-drum`).
- `backend/routes/` (`authRoutes.js`, `screenerRoutes.js`, `sessionRoutes.js`, `dashboardRoutes.js`, `resourceRoutes.js`), `backend/server.js`.

### Stage 3
- `frontend/src/utils/api.js`, `frontend/src/components/Navbar.jsx` (with Child Mode toggle & 2-step Safe Exit modal).
- `frontend/src/pages/LandingPage.jsx`, `LoginPage.jsx`, `RegisterPage.jsx`, `ScreenerPage.jsx`.

### Stage 4
- `frontend/src/pages/DashboardPage.jsx` (Asymmetric Bento-grid KPIs, Personalized Learning Engine, Recharts `AreaChart` & `BarChart`, filterable Session History table, Quick Launch in Child Mode).

### Stage 5
- `frontend/src/pages/TherapyHubPage.jsx` (`/therapy`) — Hub linking to all 3 guided activities in Caregiver and Child Modes.
- `frontend/src/pages/EmotionMirrorPage.jsx` (`/therapy/emotion-mirror`) — Live webcam preview, 4 target emotion prompts, live polling hook to `POST /api/ml/emotion-mirror`, calm match banner, session save to MongoDB.
- `frontend/src/pages/MagicCanvasPage.jsx` (`/therapy/magic-canvas`) — HTML5 drawing canvas with *Free Draw* & *Trace Shape* (Circle, Square, Triangle), muted color palette, optional webcam stream hook for OpenCV/MediaPipe telemetry, and session save.
- `frontend/src/pages/MagicDrumPage.jsx` (`/therapy/magic-drum`) — Web Audio API drum pads with sensory-safe soft tones, volume limiter slider, beat/latency tracking, and session save.
- `frontend/src/pages/ResourcesPage.jsx` (`/resources`) — Searchable, filterable directory (by query, city, and organization type) backed by `GET /api/resources`.
- `frontend/src/App.jsx` — Wired all production routes.
- `backend/.env.example`, `frontend/.env.example`, and root `README.md`.
- Verified `vite build` passes cleanly (`dist/index.html`, `dist/assets/index-kZpxiXNx.css`, `dist/assets/index-CSuNhZZx.js`) and `node -c server.js` / `seed.js` pass.

## Section C: Remaining Work
- None for the 5 implementation stages. Ready for runtime testing with MongoDB (`backend/seed.js`, `backend/server.js`), frontend dev server (`frontend/`), and optional Python ML FastAPI service (`PYTHON_ML_SERVICE_URL`).

## Section D: Next Session Continuation Prompt
> Read `HANDOFF.md` and `README.md`. All 5 stages are built. Start MongoDB, run `npm run seed` and `npm run dev` in `backend/`, and `npm run dev` in `frontend/` to run end-to-end verification or connect live Python ML endpoints in `ml-service/`.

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

## Section B: Completed Work (Stage 1)
- **`backend/` initialized:**
  - `backend/package.json` with `express`, `mongoose`, `bcryptjs`, `jsonwebtoken`, `cors`, `dotenv`, and devDependency `nodemon`. Scripts: `start`, `dev`, `seed`.
  - `backend/config/db.js` — MongoDB connection helper.
  - `backend/models/User.js` — User schema with password hashing (`bcryptjs`), role, and `childProfile`.
  - `backend/models/ScreeningResult.js` — Q-CHAT-10 (`A1`–`A10`), age, sex, jaundice, familyAsd, `qchatScore`, `riskLevel`, `probability`, `recommendedModules`.
  - `backend/models/TherapySession.js` — `emotion-mirror`, `magic-canvas`, `magic-drum` session logs and metrics.
  - `backend/models/Resource.js` — Caregiver resource directory schema.
  - `backend/seed.js` — Seeds 1 demo caregiver (`caregiver@astra.demo` / `Password123!`), 1 screening result, 7 days of therapy sessions, and 6 verified Indian autism/therapy resources.
- **`frontend/` initialized:**
  - `frontend/package.json` with `react`, `react-dom`, `react-router-dom`, `@reduxjs/toolkit`, `react-redux`, `recharts`, `lucide-react`, `tailwindcss`, `@tailwindcss/vite`, `vite`.
  - `frontend/vite.config.js` — Configured with `@tailwindcss/vite` and `/api` proxy to `http://localhost:5000`.
  - `frontend/index.html` — Loads `Plus Jakarta Sans` and `Inter` from Google Fonts.
  - `frontend/src/index.css` — Caregiver Mode & Child Mode CSS variable system, `data-mode="child"` animation/transition kill-switch, typography, and `56px` button height rule.
  - `frontend/src/store/uiSlice.js`, `frontend/src/store/authSlice.js`, `frontend/src/store/index.js` — Redux Toolkit store with `localStorage` persistence.
  - `frontend/src/main.jsx` and `frontend/src/App.jsx` — Root entry with Redux Provider, BrowserRouter, and placeholder routes.

## Section C: Remaining Work
- **Stage 2:** Build complete Express backend (`backend/server.js`, Auth middleware + routes, Screener routes, Dashboard/Analytics routes, Therapy Session routes, Resource Hub routes, and `backend/services/mlService.js` + `backend/routes/mlRoutes.js` with Python proxy + realistic fallbacks). Update `HANDOFF.md`.
- **Stage 3:** Build the Landing Page (`/`), Auth pages (`/login`, `/register`), Global Navbar with Child Mode toggle + Safe Exit modal, and Preliminary Screener (`/screener`). Update `HANDOFF.md`.
- **Stage 4:** Build Caregiver Dashboard (`/dashboard`) with Personalized Learning Engine, Recharts day-by-day improvement graphs, and Session History table. Update `HANDOFF.md`.
- **Stage 5:** Build Therapy Modules (`/therapy/emotion-mirror`, `/therapy/magic-canvas`, `/therapy/magic-drum`), Resource Hub (`/resources`), `.env.example` files, and root `README.md`. Finalize `HANDOFF.md`.

## Section D: Next Session Continuation Prompt
> Read `HANDOFF.md`, verify existing files in `backend/` and `frontend/`, and execute **Stage 2**: Build the complete Express backend in `backend/` (Auth routes, Screener routes, Dashboard/Analytics routes, Therapy Session routes, Resource Hub routes, and `services/mlService.js` + `routes/mlRoutes.js` with `PYTHON_ML_SERVICE_URL` proxy and fallbacks), then update `HANDOFF.md`.

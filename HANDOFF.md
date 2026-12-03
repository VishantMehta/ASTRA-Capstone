# ASTRA — Multi-Session Handoff Document

## Section A: Original Core Requirements
- **Product:** ASTRA (Autism Spectrum Therapeutic & Resource Assistant) — an integrated full-stack platform for preliminary autism screening, interactive therapy activities, day-by-day progress tracking, and caregiver resources.
- **Folder Structure:**
  - `frontend/` (React.js + Vite, Redux Toolkit, Tailwind CSS v4, React Router v6, Recharts, Lucide React)
  - `backend/` (Node.js, Express.js, MongoDB + Mongoose, JWT Auth, bcryptjs, CORS, dotenv)
  - `ml-service/` (Unified FastAPI server `main.py` + `requirements.txt`, preserving the 4 original model subfolders: `Screening`, `emotion_mirror_project`, `Air Canvas`, `Magic Drums`)
- **Design System (Caregiver Mode):** Flagship digital health restraint (Stripe/Linear/Apple Health). Light & Dark Caregiver themes (`data-theme="light" | "dark"`), `Plus Jakarta Sans` headings + `Inter` body.
- **Global Child Mode:** Persistent toggle in Redux Toolkit + `localStorage` (`data-mode="child"`), low-stimulation Warm Cream/Muted Sage palette, animations disabled, `56px` min button height, linear single-column layout, 2-step safe exit modal.
- **User Flow:** `Landing Page (/)` -> `Preliminary Screener (/screener)` -> `Caregiver Dashboard (/dashboard)` -> `Therapy Modules (/therapy/*)` -> `Resource Hub (/resources)`.

## Section B: Completed Work (End-to-End Live ML Integration Complete)
### Backend (`backend/`)
- `backend/server.js`: Express JSON body limit increased to `10mb` for base64 webcam frames.
- `backend/services/mlService.js`: Defaults `PYTHON_ML_SERVICE_URL` to `http://localhost:8000`, uses a `10s` timeout, forwards `image_base64` / `targetEmotion` / telemetry cleanly to all 4 FastAPI endpoints, retains graceful offline fallbacks, and returns `source: "python-ml" | "fallback"`.
- `backend/models/User.js`: Fixed Mongoose v9 async `pre('save')` hook.

### Frontend (`frontend/`)
- `ScreenerPage.jsx`: Submits Q-CHAT-10 + profile to `POST /api/ml/screener` and displays `riskLevel`, `probability`, `recommendedModules`, and engine badge.
- `EmotionMirrorPage.jsx`: Attaches offscreen `<canvas>` to `<video>`, captures `320x240` JPEG (`0.6`) base64 frames every `600ms` to `POST /api/ml/emotion-mirror`, displays live `detectedEmotion`, `confidence`, engine badge, and calm match celebration on `targetMatched === true`.
- `MagicCanvasPage.jsx`: Toggle between **Mouse / Touch** and **Air Drawing (Camera ML)**; streams throttled webcam frames to `POST /api/ml/magic-canvas` to draw via `cursorX`, `cursorY`, `isDrawing`, and `gesture` (`draw`, `erase`, `clear`), and saves session telemetry to MongoDB.
- `MagicDrumPage.jsx`: Web Audio API drum pads + optional **Air Drumming (Camera ML)** toggle streaming frames to `POST /api/ml/magic-drum` and triggering pad audio on `hitDrum`, saving session metrics to MongoDB.
- All 4 pages respect global Child Mode, and saved sessions update `DashboardPage.jsx` Recharts graphs on load.

### Unified ML Service (`ml-service/`)
- `ml-service/requirements.txt`: Conflict-free environment (`numpy==1.26.4`, `mediapipe==0.10.14`, `protobuf>=3.20.3,<5.0.0`, `opencv-python>=4.9.0`, `fer>=22.5.0`, `tensorflow>=2.15.0`, `scikit-learn==1.6.1`, `joblib>=1.4.0`, `pandas>=2.2.0`, `fastapi>=0.110.0`, `uvicorn[standard]>=0.27.0`).
- `ml-service/main.py`: FastAPI server with `lifespan` loading, `GET /health`, `POST /screener`, `POST /emotion-mirror`, `POST /magic-canvas`, and `POST /magic-drum`.

#### 3-Terminal Startup Commands
1. **ML Service (`ml-service/`):**
   ```bash
   cd ml-service
   python -m venv .venv
   # Windows: .venv\Scripts\activate  |  macOS/Linux: source .venv/bin/activate
   pip install -r requirements.txt
   uvicorn main:app --port 8000
   ```
2. **Backend (`backend/`):**
   ```bash
   cd backend
   npm run dev
   ```
3. **Frontend (`frontend/`):**
   ```bash
   cd frontend
   npm run dev
   ```

#### NumPy 2.x Pickle Compatibility Note
If `Screening/models/child_model.pkl` or `adolescent_model.pkl` fails to unpickle under `numpy==1.26.4`:
```bash
cd ml-service/Screening && python training/train_child.py && python training/train_adolescent.py
```

#### Verified JSON Schemas (`ml-service/main.py`)
1. `GET /health` -> `{ "status": "ok", "models": { "screener", "emotion_mirror", "magic_canvas", "magic_drum" } }`
2. `POST /screener` -> `{ "qchatScore": int, "riskLevel": "No Risk"|"Medium Risk"|"High Risk", "probability": float, "recommendedModules": string[] }`
3. `POST /emotion-mirror` -> `{ "detectedEmotion": str, "confidence": float, "targetMatched": bool, "faceDetected": bool, "timestamp": str }`
4. `POST /magic-canvas` -> Live: `{ "handDetected": bool, "cursorX": float, "cursorY": float, "isDrawing": bool, "gesture": str }` | Telemetry: `{ "strokesCompleted": int, "sessionDuration": float, "focusScore": float }`
5. `POST /magic-drum` -> Live: `{ "handDetected": bool, "hitDrum": str|null }` | Telemetry: `{ "beatsHit": int, "responseLatency": float, "engagementScore": float }`

## Section C: Remaining Work
- None. Full-stack application and unified Python FastAPI ML service are wired end-to-end.

## Section D: Next Session Continuation Prompt
> Read `HANDOFF.md`. Run the 3 terminals (`ml-service`: `uvicorn main:app --port 8000`, `backend`: `npm run dev`, `frontend`: `npm run dev`) and perform live end-to-end testing in the browser.

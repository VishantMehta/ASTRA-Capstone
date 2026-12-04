"""
ASTRA Unified FastAPI ML Server
===============================
Combines all 4 ML modules (Screening, Emotion Mirror, Magic Canvas, Magic Drum)
into one headless REST API server matching backend/services/mlService.js.

Run:
    uvicorn main:app --host 0.0.0.0 --port 8000 --reload
"""

import base64
import logging
import os
import sys
import threading
import time
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Literal, Optional, Tuple

os.environ.setdefault("OPENCV_AVFOUNDATION_SKIP_AUTH", "1")

# Import TensorFlow before cv2/numpy/pandas on Windows so its native DLL runtime initializes cleanly.
try:
    import tensorflow as _tf  # noqa: F401
except Exception:
    pass

import cv2
import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

logger = logging.getLogger("astra.ml")
logging.basicConfig(level=logging.INFO)

BASE_DIR = Path(__file__).resolve().parent


# ---------------------------------------------------------------------------
# Helpers & Filters
# ---------------------------------------------------------------------------

class OneEuroFilter:
    """Smooths fingertip jitter while preserving fast movement responsiveness."""

    def __init__(self, min_cutoff: float = 1.2, beta: float = 0.012, d_cutoff: float = 1.0) -> None:
        self.min_cutoff = min_cutoff
        self.beta = beta
        self.d_cutoff = d_cutoff
        self._x: Optional[np.ndarray] = None
        self._dx = np.zeros(2)
        self._t = 0.0

    def reset(self) -> None:
        self._x = None
        self._dx = np.zeros(2)
        self._t = 0.0

    @staticmethod
    def _alpha(cutoff: float, dt: float) -> float:
        return 1.0 / (1.0 + 1.0 / (2.0 * np.pi * cutoff * dt))

    def __call__(self, point: Tuple[float, float], t: float) -> Tuple[float, float]:
        x = np.array(point, dtype=float)
        if self._x is None:
            self._x, self._t = x, t
        else:
            dt = max(t - self._t, 1e-3)
            self._t = t
            a_d = self._alpha(self.d_cutoff, dt)
            self._dx = a_d * (x - self._x) / dt + (1 - a_d) * self._dx
            cutoff = self.min_cutoff + self.beta * float(np.linalg.norm(self._dx))
            a = self._alpha(cutoff, dt)
            self._x = a * x + (1 - a) * self._x
        return float(self._x[0]), float(self._x[1])


def decode_jpeg_bytes(raw: bytes) -> Optional[np.ndarray]:
    """Decodes raw JPEG bytes into an OpenCV BGR frame."""
    arr = np.frombuffer(raw, np.uint8)
    return cv2.imdecode(arr, cv2.IMREAD_COLOR)


def decode_base64_image(image_base64: str) -> np.ndarray:
    """Decodes a base64 / data-URI image string into an OpenCV BGR frame."""
    encoded = image_base64.split(",", 1)[1] if "," in image_base64 else image_base64
    try:
        raw = base64.b64decode(encoded)
        frame = decode_jpeg_bytes(raw)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid base64 image: {exc}") from exc
    if frame is None:
        raise HTTPException(status_code=400, detail="Could not decode image frame")
    return frame


def finger_up(lm: Any, tip: int, pip: int) -> bool:
    """Checks if a finger is extended by comparing tip vs PIP distance from wrist."""
    tip_d = float(np.hypot(lm[tip].x - lm[0].x, lm[tip].y - lm[0].y))
    pip_d = float(np.hypot(lm[pip].x - lm[0].x, lm[pip].y - lm[0].y))
    return tip_d > pip_d * 1.12


DRUM_ZONES: Dict[str, Tuple[float, float, float, float]] = {
    "hi_hat": (0.08, 0.10, 0.30, 0.40),
    "crash": (0.70, 0.10, 0.92, 0.40),
    "kick": (0.08, 0.60, 0.30, 0.90),
    "snare": (0.70, 0.60, 0.92, 0.90),
}


# ---------------------------------------------------------------------------
# Global Runtime State (Populated in FastAPI lifespan)
# ---------------------------------------------------------------------------

state: Dict[str, Any] = {
    "screener_models": {},
    "fer_detector": None,
    "face_mesh": None,
    "face_landmarker": None,
    "hands": None,
    "hands_lock": threading.Lock(),
    "canvas_filter": OneEuroFilter(),
    "model_status": {
        "screener": "not_loaded",
        "emotion_mirror": "not_loaded",
        "magic_canvas": "not_loaded",
        "magic_drum": "not_loaded",
    },
}


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # 1. Load Screener (.pkl bundles)
    try:
        screening_dir = BASE_DIR / "Screening" / "models"
        state["screener_models"] = {
            "child": joblib.load(screening_dir / "child_model.pkl"),
            "adolescent": joblib.load(screening_dir / "adolescent_model.pkl"),
        }
        state["model_status"]["screener"] = "loaded"
        logger.info("Screener models loaded (child + adolescent).")
    except Exception as exc:
        msg = (
            f"error: {exc} "
            "(If NumPy 2.x pickle mismatch occurred under numpy==1.26.4, re-export .pkl files; see HANDOFF.md)"
        )
        state["model_status"]["screener"] = msg
        logger.warning("Screener load failed: %s", msg)

    # 2. Load Emotion Mirror (FER + optional MediaPipe Face Mesh / FaceLandmarker)
    try:
        try:
            from fer import FER
        except ImportError:
            from fer.fer import FER

        state["fer_detector"] = FER(mtcnn=False)

        try:
            import mediapipe as mp

            if hasattr(mp, "solutions") and hasattr(mp.solutions, "face_mesh"):
                state["face_mesh"] = mp.solutions.face_mesh.FaceMesh(
                    static_image_mode=True,
                    max_num_faces=1,
                    refine_landmarks=True,
                    min_detection_confidence=0.5,
                )
            else:
                from mediapipe.tasks import python as mp_python
                from mediapipe.tasks.python import vision as mp_vision

                task_path = BASE_DIR / "emotion_mirror_project" / "face_landmarker.task"
                if task_path.exists():
                    options = mp_vision.FaceLandmarkerOptions(
                        base_options=mp_python.BaseOptions(model_asset_path=str(task_path)),
                        num_faces=1,
                    )
                    state["face_landmarker"] = mp_vision.FaceLandmarker.create_from_options(options)
        except Exception as mp_exc:
            logger.warning("Optional MediaPipe FaceMesh init skipped: %s", mp_exc)

        state["model_status"]["emotion_mirror"] = "loaded"
        logger.info("Emotion Mirror (FER) loaded.")
    except Exception as exc:
        state["model_status"]["emotion_mirror"] = f"error: {exc}"
        logger.warning("Emotion Mirror load failed: %s", exc)

    # 3. Load MediaPipe Hands (shared by Magic Canvas & Magic Drum)
    try:
        if "tensorflow" not in sys.modules:
            sys.modules["tensorflow"] = None  # prevent MediaPipe from failing if TF is unavailable
        import mediapipe as mp

        if not hasattr(mp, "solutions") or not hasattr(mp.solutions, "hands"):
            raise RuntimeError("mediapipe.solutions.hands unavailable; install mediapipe==0.10.14")

        state["hands"] = mp.solutions.hands.Hands(
            static_image_mode=False,
            model_complexity=0,
            max_num_hands=1,
            min_detection_confidence=0.55,
            min_tracking_confidence=0.5,
        )
        state["model_status"]["magic_canvas"] = "loaded"
        state["model_status"]["magic_drum"] = "loaded"
        logger.info("MediaPipe Hands loaded for Magic Canvas & Magic Drum.")
    except Exception as exc:
        err = f"error: {exc}"
        state["model_status"]["magic_canvas"] = err
        state["model_status"]["magic_drum"] = err
        logger.warning("MediaPipe Hands load failed: %s", exc)

    yield

    # Clean shutdown
    for key in ("face_mesh", "face_landmarker", "hands"):
        resource = state.get(key)
        if resource is not None and hasattr(resource, "close"):
            try:
                resource.close()
            except Exception:
                pass


app = FastAPI(
    title="ASTRA Unified ML Service",
    description="Unified FastAPI inference server for Screening, Emotion Mirror, Magic Canvas, and Magic Drum.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:5000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Pydantic Schemas
# ---------------------------------------------------------------------------

class ScreenerRequest(BaseModel):
    group: Literal["child", "adolescent"]
    answers: List[Literal[0, 1]] = Field(..., min_length=10, max_length=10)  # 0 = Yes, 1 = No
    age: int
    sex: Literal["m", "f"]
    jaundice: bool
    familyAsd: bool


class EmotionMirrorRequest(BaseModel):
    image_base64: Optional[str] = None
    targetEmotion: str = "happy"


class MagicCanvasRequest(BaseModel):
    image_base64: Optional[str] = None
    strokesCompleted: Optional[int] = None
    sessionDuration: Optional[float] = None


class MagicDrumRequest(BaseModel):
    image_base64: Optional[str] = None
    beatsHit: Optional[int] = None
    responseLatency: Optional[float] = None


# ---------------------------------------------------------------------------
# Health Endpoint
# ---------------------------------------------------------------------------

@app.get("/health")
def health():
    return {
        "status": "ok",
        "models": state["model_status"],
    }


# ---------------------------------------------------------------------------
# 1. POST /screener
# ---------------------------------------------------------------------------

# Same logic as Screening/app.py. The datasets store each item as the AQ-10 item
# code (0/1): for these items "Yes" is coded 1, for all others "No" is coded 1.
AGREE_CODED = {"child": {1, 5, 7, 10}, "adolescent": {1, 5, 8, 10}}


def encode_answers(group: str, answers: List[int]) -> List[int]:
    return [int((choice == 0) == (number in AGREE_CODED[group])) for number, choice in enumerate(answers, 1)]


@app.post("/screener")
def predict_screener(payload: ScreenerRequest):
    bundle = state["screener_models"].get(payload.group)
    if bundle is None:
        raise HTTPException(status_code=503, detail="Screening model is not loaded")

    low, high = bundle["age_range"]
    if not low <= payload.age <= high:
        raise HTTPException(status_code=400, detail=f"Age must be from {low} to {high}.")

    items = encode_answers(payload.group, payload.answers)
    row = items + [payload.age, int(payload.sex == "m"), int(payload.jaundice), int(payload.familyAsd)]
    frame = pd.DataFrame([row], columns=bundle["features"])
    model = bundle["model"]
    probability = float(model.predict_proba(frame)[0][list(model.classes_).index(1)])
    positive = probability >= bundle["threshold"]

    return {
        "group": payload.group,
        "encodedAnswers": items,
        "qchatScore": sum(items),
        "outcome": "Positive" if positive else "Negative",
        "probability": probability,
        "showScore": bool(bundle["show_score"]),
        # App-level suggestion for practice activities; not a model output.
        "recommendedModules": ["emotion-mirror", "magic-canvas", "magic-drum"]
        if positive
        else ["magic-canvas", "magic-drum"],
    }


# ---------------------------------------------------------------------------
# 2. POST /emotion-mirror
# ---------------------------------------------------------------------------

@app.post("/emotion-mirror")
def analyze_emotion_mirror(payload: EmotionMirrorRequest):
    timestamp = datetime.now(timezone.utc).isoformat()
    target = payload.targetEmotion.strip().lower()
    if target == "surprised":
        target = "surprise"

    if not payload.image_base64:
        return {
            "detectedEmotion": "neutral",
            "confidence": 0.0,
            "targetMatched": False,
            "faceDetected": False,
            "timestamp": timestamp,
        }

    frame = decode_base64_image(payload.image_base64)
    mirror_frame = cv2.flip(frame, 1)

    detector = state.get("fer_detector")
    if detector is None:
        raise HTTPException(status_code=503, detail="FER emotion detector is not loaded")

    results = detector.detect_emotions(mirror_frame)
    if results:
        emotions = results[0].get("emotions", {})
        if emotions:
            dominant = max(emotions, key=emotions.get)
            confidence = float(emotions.get(dominant, 0.0))
            return {
                "detectedEmotion": dominant,
                "confidence": round(confidence, 2),
                "targetMatched": dominant.lower() == target,
                "faceDetected": True,
                "emotions": {k: round(float(v), 2) for k, v in emotions.items()},
                "timestamp": timestamp,
            }

    return {
        "detectedEmotion": "neutral",
        "confidence": 0.0,
        "targetMatched": False,
        "faceDetected": False,
        "timestamp": timestamp,
    }


# ---------------------------------------------------------------------------
# 3. POST /magic-canvas & WS /ws/magic-canvas
# ---------------------------------------------------------------------------

def _process_magic_canvas_frame(frame: np.ndarray) -> Dict[str, Any]:
    hands = state.get("hands")
    if hands is None:
        raise HTTPException(status_code=503, detail="MediaPipe Hands is not loaded")

    flipped = cv2.flip(frame, 1)
    rgb = cv2.cvtColor(flipped, cv2.COLOR_BGR2RGB)
    with state["hands_lock"]:
        results = hands.process(rgb)

    if not results.multi_hand_landmarks:
        state["canvas_filter"].reset()
        return {
            "handDetected": False,
            "cursorX": 0.0,
            "cursorY": 0.0,
            "isDrawing": False,
            "gesture": "none",
        }

    lm = results.multi_hand_landmarks[0].landmark
    cx, cy = state["canvas_filter"]((lm[8].x, lm[8].y), time.monotonic())
    cx = max(0.0, min(1.0, cx))
    cy = max(0.0, min(1.0, cy))

    idx_up = finger_up(lm, 8, 6)
    mid_up = finger_up(lm, 12, 10)
    ring_up = finger_up(lm, 16, 14)
    pinky_up = finger_up(lm, 20, 18)

    if idx_up and mid_up and ring_up and pinky_up:
        gesture = "clear"
        is_drawing = False
    elif idx_up and mid_up:
        gesture = "erase"
        is_drawing = False
    elif idx_up and not mid_up:
        gesture = "draw"
        is_drawing = True
    else:
        gesture = "idle"
        is_drawing = False

    return {
        "handDetected": True,
        "cursorX": round(cx, 4),
        "cursorY": round(cy, 4),
        "isDrawing": is_drawing,
        "gesture": gesture,
    }


@app.post("/magic-canvas")
def magic_canvas(payload: MagicCanvasRequest):
    if payload.image_base64:
        return _process_magic_canvas_frame(decode_base64_image(payload.image_base64))

    strokes = int(payload.strokesCompleted or 0)
    duration = float(payload.sessionDuration or 0.0)
    focus_score = float(min(100, round(50 + strokes * 2.5 + min(duration / 15.0, 25.0))))
    return {
        "strokesCompleted": strokes,
        "sessionDuration": duration,
        "focusScore": focus_score,
    }


@app.websocket("/ws/magic-canvas")
async def ws_magic_canvas(websocket: WebSocket):
    await websocket.accept()
    try:
        while True:
            raw = await websocket.receive_bytes()
            frame = decode_jpeg_bytes(raw)
            if frame is None:
                continue
            await websocket.send_json(_process_magic_canvas_frame(frame))
    except WebSocketDisconnect:
        pass


# ---------------------------------------------------------------------------
# 4. POST /magic-drum & WS /ws/magic-drum
# ---------------------------------------------------------------------------

def _process_magic_drum_frame(frame: np.ndarray) -> Dict[str, Any]:
    hands = state.get("hands")
    if hands is None:
        raise HTTPException(status_code=503, detail="MediaPipe Hands is not loaded")

    flipped = cv2.flip(frame, 1)
    rgb = cv2.cvtColor(flipped, cv2.COLOR_BGR2RGB)
    with state["hands_lock"]:
        results = hands.process(rgb)

    if not results.multi_hand_landmarks:
        return {"handDetected": False, "hitDrum": None}

    lm = results.multi_hand_landmarks[0].landmark
    x, y = float(lm[8].x), float(lm[8].y)

    hit_drum = None
    for name, (x1, y1, x2, y2) in DRUM_ZONES.items():
        if x1 <= x <= x2 and y1 <= y <= y2:
            hit_drum = name
            break

    return {
        "handDetected": True,
        "hitDrum": hit_drum,
    }


@app.post("/magic-drum")
def magic_drum(payload: MagicDrumRequest):
    if payload.image_base64:
        return _process_magic_drum_frame(decode_base64_image(payload.image_base64))

    beats = int(payload.beatsHit or 0)
    latency = float(payload.responseLatency if payload.responseLatency is not None else 320.0)
    engagement_score = float(
        min(100, max(40, round(55 + beats * 1.5 - max(0.0, latency - 300.0) / 25.0)))
    )
    return {
        "beatsHit": beats,
        "responseLatency": latency,
        "engagementScore": engagement_score,
    }


@app.websocket("/ws/magic-drum")
async def ws_magic_drum(websocket: WebSocket):
    await websocket.accept()
    try:
        while True:
            raw = await websocket.receive_bytes()
            frame = decode_jpeg_bytes(raw)
            if frame is None:
                continue
            await websocket.send_json(_process_magic_drum_frame(frame))
    except WebSocketDisconnect:
        pass

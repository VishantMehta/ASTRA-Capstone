"""
Emotion Mirror - FastAPI REST API & Streaming Server
===================================================
Wraps the EmotionMirror OpenCV/MediaPipe/FER engine inside a FastAPI server.

Key Features:
- GET  /api/emotion       -> Returns current dominant emotion & probabilities as JSON
- GET  /video_feed        -> Live MJPEG video stream of the mirror with facial landmarks
- POST /api/analyze_frame -> Analyze an uploaded frame (simulating Node.js / React client payload)
- GET  /                  -> Interactive Developer Dashboard with live mirror & JSON inspector
- GET  /docs              -> Interactive Swagger OpenAPI documentation
- Full CORS enabled for React.js / Node.js integration
"""

import time
import base64
import cv2
import numpy as np
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException
from fastapi.responses import JSONResponse, StreamingResponse, HTMLResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional

from camera_service import EmotionMirror

# Global instance of EmotionMirror engine
# Using emotion_interval=3 to run FER every 3 frames while MediaPipe Face Mesh
# runs at full 30 FPS for optimal performance.
mirror = EmotionMirror(camera_index=0, emotion_interval=3, use_mtcnn=False)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Lifecycle manager: starts the camera loop on boot and stops on shutdown."""
    print("Initializing Emotion Mirror backend...")
    mirror.start()
    yield
    print("Shutting down Emotion Mirror backend...")
    mirror.stop()


app = FastAPI(
    title="Emotion Mirror API",
    description="Python CV backend providing real-time facial emotion recognition & landmarks for React/Node.js",
    version="1.0.0",
    lifespan=lifespan
)

# Enable CORS for React.js (localhost:3000 / localhost:5173) and Node.js backends
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Adjust in production to match your React/Node domain
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/emotion", tags=["Emotion Detection"])
async def get_current_emotion():
    """
    REST API Endpoint: Returns the latest detected emotion as JSON.
    Simulates how this Python backend sends real-time emotion data
    to a Node.js or React.js platform.

    Response Example:
    {
      "status": "success",
      "face_detected": true,
      "dominant_emotion": "happy",
      "confidence": 0.89,
      "emotions": {
        "happy": 0.89,
        "neutral": 0.08,
        "surprise": 0.02,
        "sad": 0.01,
        ...
      },
      "landmarks_count": 478,
      "timestamp": "2026-10-23T05:30:00.000Z"
    }
    """
    data = mirror.get_latest_emotion()
    return JSONResponse(content=data)


def generate_frames():
    """Generator for MJPEG video stream."""
    while True:
        frame_bytes = mirror.get_jpeg_frame()
        if frame_bytes is None:
            time.sleep(0.03)
            continue

        yield (b'--frame\r\n'
               b'Content-Type: image/jpeg\r\n\r\n' + frame_bytes + b'\r\n')
        time.sleep(0.03)  # ~30 FPS


@app.get("/video_feed", tags=["Streaming"])
async def video_feed():
    """
    MJPEG Live Video Stream.
    Can be directly rendered in React as:
    `<img src="http://localhost:8000/video_feed" alt="Emotion Mirror Feed" />`
    """
    return StreamingResponse(
        generate_frames(),
        media_type="multipart/x-mixed-replace; boundary=frame"
    )


class FramePayload(BaseModel):
    image_base64: str  # Base64-encoded image frame sent from frontend/Node.js


@app.post("/api/analyze_frame", tags=["On-Demand Analysis"])
async def analyze_frame_endpoint(payload: FramePayload):
    """
    Simulates receiving an image frame from Node.js / React (via base64),
    flipping it, running FER emotion detection, and returning the JSON result.
    """
    try:
        # Decode base64 string
        encoded_data = payload.image_base64
        if "," in encoded_data:
            encoded_data = encoded_data.split(",")[1]

        image_bytes = base64.b64decode(encoded_data)
        np_arr = np.frombuffer(image_bytes, np.uint8)
        frame = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)

        if frame is None:
            raise HTTPException(status_code=400, detail="Invalid image data")

        # Mirror flip
        mirror_frame = cv2.flip(frame, 1)

        # Detect emotion using FER
        if mirror.fer_detector is not None:
            results = mirror.fer_detector.detect_emotions(mirror_frame)
            if results:
                best = results[0]
                emotions = best.get("emotions", {})
                dominant = max(emotions, key=emotions.get) if emotions else "neutral"
                return {
                    "status": "success",
                    "face_detected": True,
                    "dominant_emotion": dominant,
                    "confidence": emotions.get(dominant, 0.0),
                    "emotions": emotions,
                    "box": best.get("box")
                }

        return {
            "status": "no_face_detected",
            "face_detected": False,
            "dominant_emotion": "neutral",
            "confidence": 0.0,
            "emotions": {}
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/", response_class=HTMLResponse, tags=["Dashboard"])
async def developer_dashboard():
    """
    Built-in Developer Dashboard demonstrating:
    1. Live Video Mirror with MediaPipe Face Mesh & Emotion HUD
    2. Real-time JSON Polling simulation (how React / Node.js communicates)
    3. Emotion confidence meters
    """
    html_content = """
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Emotion Mirror - Prototype Dashboard</title>
        <style>
            :root {
                --bg-primary: #0f172a;
                --bg-card: #1e293b;
                --text-main: #f8fafc;
                --text-muted: #94a3b8;
                --accent-blue: #38bdf8;
                --accent-green: #4ade80;
                --border-color: #334155;
            }
            body {
                margin: 0;
                padding: 24px;
                background-color: var(--bg-primary);
                color: var(--text-main);
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            }
            .header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                border-bottom: 1px solid var(--border-color);
                padding-bottom: 16px;
                margin-bottom: 24px;
            }
            .header h1 {
                margin: 0;
                font-size: 1.6rem;
                display: flex;
                align-items: center;
                gap: 10px;
            }
            .badge {
                font-size: 0.75rem;
                background: #0369a1;
                color: #e0f2fe;
                padding: 4px 10px;
                border-radius: 9999px;
            }
            .links a {
                color: var(--accent-blue);
                text-decoration: none;
                margin-left: 16px;
                font-weight: 500;
            }
            .grid {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 24px;
            }
            @media (max-width: 900px) {
                .grid { grid-template-columns: 1fr; }
            }
            .card {
                background: var(--bg-card);
                border: 1px solid var(--border-color);
                border-radius: 12px;
                padding: 20px;
                box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
            }
            .card h2 {
                margin-top: 0;
                font-size: 1.15rem;
                color: var(--accent-blue);
                display: flex;
                justify-content: space-between;
                align-items: center;
            }
            .video-container {
                position: relative;
                width: 100%;
                aspect-ratio: 4/3;
                background: #000;
                border-radius: 8px;
                overflow: hidden;
            }
            .video-container img {
                width: 100%;
                height: 100%;
                object-fit: cover;
            }
            .dominant-display {
                margin: 16px 0;
                padding: 16px;
                border-radius: 8px;
                background: rgba(56, 189, 248, 0.1);
                border-left: 4px solid var(--accent-blue);
                display: flex;
                justify-content: space-between;
                align-items: center;
            }
            .dominant-display .label {
                font-size: 0.85rem;
                color: var(--text-muted);
            }
            .dominant-display .val {
                font-size: 1.5rem;
                font-weight: 700;
                text-transform: uppercase;
                color: var(--accent-green);
            }
            .meter-row {
                margin-bottom: 10px;
            }
            .meter-header {
                display: flex;
                justify-content: space-between;
                font-size: 0.85rem;
                margin-bottom: 4px;
                text-transform: capitalize;
            }
            .meter-bar {
                height: 8px;
                background: #334155;
                border-radius: 4px;
                overflow: hidden;
            }
            .meter-fill {
                height: 100%;
                background: var(--accent-blue);
                width: 0%;
                transition: width 0.25s ease-out;
            }
            pre {
                background: #0b1120;
                border: 1px solid var(--border-color);
                border-radius: 8px;
                padding: 14px;
                color: #38bdf8;
                font-size: 0.85rem;
                max-height: 280px;
                overflow-y: auto;
            }
            .endpoint-pill {
                background: #14532d;
                color: #86efac;
                padding: 2px 8px;
                border-radius: 4px;
                font-family: monospace;
                font-size: 0.8rem;
            }
        </style>
    </head>
    <body>
        <div class="header">
            <h1>🎭 Emotion Mirror <span>Prototype</span></h1>
            <div class="links">
                <span class="badge">OpenCV • MediaPipe FaceMesh • FER</span>
                <a href="/api/emotion" target="_blank">GET /api/emotion</a>
                <a href="/docs" target="_blank">API Swagger Docs</a>
            </div>
        </div>

        <div class="grid">
            <!-- Video Mirror Section -->
            <div class="card">
                <h2>
                    <span>Live Mirror Feed</span>
                    <span class="endpoint-pill">GET /video_feed</span>
                </h2>
                <div class="video-container">
                    <img src="/video_feed" alt="Emotion Mirror Feed" onerror="this.src='data:image/svg+xml,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'640\' height=\'480\'><rect width=\'100%\' height=\'100%\' fill=\'%231e293b\'/><text x=\'50%\' y=\'50%\' fill=\'%2394a3b8\' dominant-baseline=\'middle\' text-anchor=\'middle\'>Waiting for video stream...</text></svg>';" />
                </div>
                <p style="font-size:0.85rem; color: var(--text-muted); margin-top: 10px;">
                    ⚡ Captured via <code>cv2.VideoCapture(0)</code>, flipped with <code>cv2.flip(frame, 1)</code>,
                    with 468+ facial landmarks rendered via MediaPipe Face Mesh.
                </p>
            </div>

            <!-- React/Node Integration Simulation -->
            <div class="card">
                <h2>
                    <span>Simulated Frontend Consumer (React/Node.js)</span>
                    <span class="endpoint-pill">Polling: 200ms</span>
                </h2>

                <div class="dominant-display">
                    <div>
                        <div class="label">Detected Dominant Emotion</div>
                        <div class="val" id="dominantText">--</div>
                    </div>
                    <div style="text-align: right;">
                        <div class="label">Confidence</div>
                        <div class="val" id="confidenceText" style="color: var(--accent-blue);">0%</div>
                    </div>
                </div>

                <!-- Emotion probability meters -->
                <div id="metersContainer"></div>

                <h3 style="font-size: 0.95rem; margin-top: 20px; color: var(--text-muted);">
                    Raw JSON Output from <a href="/api/emotion" target="_blank" style="color:var(--accent-blue);">/api/emotion</a>:
                </h3>
                <pre id="jsonInspector">Loading JSON...</pre>
            </div>
        </div>

        <script>
            const emotionsList = ['happy', 'sad', 'neutral', 'surprise', 'angry', 'fear', 'disgust'];
            const container = document.getElementById('metersContainer');

            // Build meter elements
            emotionsList.forEach(emo => {
                const row = document.createElement('div');
                row.className = 'meter-row';
                row.innerHTML = `
                    <div class="meter-header">
                        <span>${emo}</span>
                        <span id="score-${emo}">0%</span>
                    </div>
                    <div class="meter-bar">
                        <div class="meter-fill" id="fill-${emo}"></div>
                    </div>
                `;
                container.appendChild(row);
            });

            async function fetchEmotionData() {
                try {
                    const res = await fetch('/api/emotion');
                    if (!res.ok) return;
                    const data = await res.json();

                    document.getElementById('dominantText').textContent = data.dominant_emotion || 'neutral';
                    document.getElementById('confidenceText').textContent = Math.round((data.confidence || 0) * 100) + '%';
                    document.getElementById('jsonInspector').textContent = JSON.stringify(data, null, 2);

                    const emotions = data.emotions || {};
                    emotionsList.forEach(emo => {
                        const val = emotions[emo] || 0;
                        const pct = Math.round(val * 100);
                        const scoreEl = document.getElementById(`score-${emo}`);
                        const fillEl = document.getElementById(`fill-${emo}`);
                        if (scoreEl) scoreEl.textContent = `${pct}%`;
                        if (fillEl) fillEl.style.width = `${pct}%`;
                    });
                } catch (err) {
                    console.error("Polling error:", err);
                }
            }

            // Poll /api/emotion every 250ms simulating React useEffect/setInterval
            setInterval(fetchEmotionData, 250);
            fetchEmotionData();
        </script>
    </body>
    </html>
    """
    return HTMLResponse(content=html_content)


if __name__ == "__main__":
    import uvicorn
    # Run FastAPI server on http://localhost:8000
    print("\n" + "=" * 60)
    print("🎭 Starting Emotion Mirror FastAPI Server")
    print("📍 Dashboard URL : http://localhost:8000")
    print("📍 REST Endpoint : http://localhost:8000/api/emotion")
    print("📍 Video Stream  : http://localhost:8000/video_feed")
    print("📍 Swagger Docs  : http://localhost:8000/docs")
    print("=" * 60 + "\n")
    uvicorn.run("app:app", host="0.0.0.0", port=8000, reload=False)

# Emotion Mirror Prototype 🎭

An **Emotion Mirror** AI module that captures the webcam feed, renders facial landmarks with **MediaPipe Face Mesh**, classifies user emotions using **FER (Facial Expression Recognition)**, and exposes the detected emotions through a **FastAPI / Flask REST API** for integration with **Node.js** and **React.js**.

---

## 📋 Features

1. **Mirror Webcam Feed**: Captures webcam via `cv2.VideoCapture(0)` and applies a horizontal flip (`cv2.flip(frame, 1)`) for an intuitive mirror view.
2. **MediaPipe Face Mesh**: Converts BGR frames to RGB and tracks 468+ facial landmarks (tessellation, contours, eyes, lips).
3. **FER Emotion Classifier**: Classifies emotions (`happy`, `sad`, `neutral`, `surprise`, `angry`, `fear`, `disgust`) and identifies the dominant emotion and confidence percentage.
4. **REST API Endpoint (`GET /api/emotion`)**: Returns JSON payload containing current emotion breakdown, face detection status, bounding box, and timestamps.
5. **Live Video Feed (`GET /video_feed`)**: MJPEG video streaming of the mirror with HUD and mesh drawn on-frame.
6. **React.js & Node.js Ready**: Built-in CORS support and simple REST polling/streaming integration.
7. **Interactive Developer Dashboard (`GET /`)**: Built-in test UI with live mirror, emotion meters, and JSON inspector.

---

## 🛠️ Installation & Setup

### 1. Create & Activate a Virtual Environment

```bash
# On macOS / Linux:
python3 -m venv venv
source venv/bin/activate

# On Windows (PowerShell):
python -m venv venv
.\venv\Scripts\Activate.ps1
```

### 2. Install Required Dependencies

```bash
pip install --upgrade pip
pip install -r requirements.txt
```

Or install directly via pip:
```bash
pip install opencv-python mediapipe fer tensorflow fastapi "uvicorn[standard]" flask
```

> **Note for macOS (Apple Silicon M1/M2/M3)**: If TensorFlow prompts for metal acceleration, you can optionally install `pip install tensorflow-metal`.

---

## 🚀 Running the Prototype

### Option A: Modern FastAPI Server (Recommended)
Includes OpenAPI Swagger docs, live MJPEG video stream, CORS, and Developer Dashboard:

```bash
python3 app.py
```
* **Developer Dashboard**: [http://localhost:8000](http://localhost:8000)
* **REST API Endpoint**: [http://localhost:8000/api/emotion](http://localhost:8000/api/emotion)
* **Live Video Stream**: [http://localhost:8000/video_feed](http://localhost:8000/video_feed)
* **Swagger API Docs**: [http://localhost:8000/docs](http://localhost:8000/docs)

---

### Option B: Flask Server (Alternative)

```bash
python3 app_flask.py
```
* **REST API Endpoint**: [http://localhost:5000/api/emotion](http://localhost:5000/api/emotion)
* **Live Video Stream**: [http://localhost:5000/video_feed](http://localhost:5000/video_feed)

---

### Option C: Standalone Desktop OpenCV Window
Runs directly in an OpenCV desktop window without web servers:

```bash
python3 emotion_mirror_standalone.py
```
*(Press `q` or `ESC` to quit)*

---

## 📡 REST API Specification

### `GET /api/emotion`

Returns the current emotion state detected by the camera pipeline.

#### Response Example:
```json
{
  "status": "success",
  "face_detected": true,
  "dominant_emotion": "happy",
  "confidence": 0.94,
  "emotions": {
    "happy": 0.94,
    "neutral": 0.03,
    "surprise": 0.02,
    "sad": 0.01,
    "angry": 0.0,
    "fear": 0.0,
    "disgust": 0.0
  },
  "bounding_box": {
    "x": 210,
    "y": 130,
    "width": 220,
    "height": 220
  },
  "landmarks_count": 478,
  "timestamp": "2026-10-23T05:30:00.000000Z"
}
```

---

## ⚛️ React.js Integration Example

Here is how your React.js frontend can consume the Python backend:

```jsx
import React, { useEffect, useState } from "react";

export default function EmotionMirrorWidget() {
  const [emotionData, setEmotionData] = useState(null);

  useEffect(() => {
    // Poll the Python backend /api/emotion every 250ms
    const interval = setInterval(async () => {
      try {
        const response = await fetch("http://localhost:8000/api/emotion");
        if (response.ok) {
          const data = await response.json();
          setEmotionData(data);
        }
      } catch (err) {
        console.error("Failed to connect to Python backend:", err);
      }
    }, 250);

    return () => clearInterval(interval);
  }, []);

  return (
    <div style={{ padding: "20px", fontFamily: "sans-serif" }}>
      <h2>Emotion Mirror (React Client)</h2>
      
      {/* Live Video Feed from Python backend */}
      <img
        src="http://localhost:8000/video_feed"
        alt="Live Emotion Mirror"
        style={{ width: "480px", borderRadius: "10px", border: "2px solid #333" }}
      />

      <div style={{ marginTop: "15px" }}>
        <h3>Current Emotion: <span style={{ color: "#0070f3" }}>{emotionData?.dominant_emotion || "Analyzing..."}</span></h3>
        <p>Confidence: {emotionData ? Math.round(emotionData.confidence * 100) : 0}%</p>
      </div>
    </div>
  );
}
```

---

## 🟢 Node.js / Express Proxy Example

If Node.js acts as an intermediate BFF (Backend-For-Frontend):

```javascript
const express = require('express');
const axios = require('axios');
const app = express();

const PYTHON_BACKEND_URL = 'http://localhost:8000/api/emotion';

// Route for Node.js clients
app.get('/api/user-emotion', async (req, res) => {
  try {
    const response = await axios.get(PYTHON_BACKEND_URL);
    // Enrich or store emotion in Node.js database
    res.json({
      success: true,
      data: response.data,
      receivedAt: new Date().toISOString()
    });
  } catch (error) {
    res.status(502).json({ error: 'Python Emotion Mirror service unreachable' });
  }
});

app.listen(3001, () => console.log('Node.js server listening on port 3001'));
```

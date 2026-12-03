# Emotion Mirror — The Complete Architectural & Operational Guide

> **Welcome!** If you have just cloned this repository or arrived at this project on a brand-new machine with zero prior context, **this guide is for you**.  
> It explains **what** this project is, **why** each component exists, **how** the computer vision pipeline functions under the hood, and **how to set it up and run it on macOS, Windows, or Linux from scratch**.

---

## 📑 Table of Contents

1. [Executive Summary & Concept](#1-executive-summary--concept)
2. [End-to-End System Architecture](#2-end-to-end-system-architecture)
3. [File-by-File Breakdown](#3-file-by-file-breakdown)
4. [Step-by-Step Setup on a Brand-New Machine](#4-step-by-step-setup-on-a-brand-new-machine)
   - [macOS Setup](#macos-setup)
   - [Windows Setup](#windows-setup)
   - [Ubuntu / Linux Setup](#ubuntu--linux-setup)
5. [How to Run (3 Execution Modes)](#5-how-to-run-3-execution-modes)
   - [Mode 1: Modern FastAPI Server (Recommended)](#mode-1-modern-fastapi-server-recommended)
   - [Mode 2: Alternative Flask Server](#mode-2-alternative-flask-server)
   - [Mode 3: Standalone Desktop OpenCV Window](#mode-3-standalone-desktop-opencv-window)
6. [REST API Documentation & Endpoints](#6-rest-api-documentation--endpoints)
7. [Integrating with Node.js & React.js](#7-integrating-with-nodejs--reactjs)
8. [Engineering Design Decisions & Gotchas Solved](#8-engineering-design-decisions--gotchas-solved)
9. [Troubleshooting & Frequently Asked Questions](#9-troubleshooting--frequently-asked-questions)

---

## 1. Executive Summary & Concept

### What is the Emotion Mirror?
The **Emotion Mirror** is an intelligent visual feedback module designed for affective computing. When a user looks into their webcam:
1. **The Mirror Effect**: The video feed is captured and flipped horizontally so moving your right hand moves the right side of the screen (mimicking a physical mirror).
2. **Facial Geometry Tracking**: High-precision facial mesh points (468–478 landmarks) are tracked in real time across the eyes, eyebrows, nose, mouth contours, and face oval using **Google MediaPipe Face Mesh**.
3. **Facial Expression Recognition (FER)**: A deep-learning convolutional neural network classifies the user's emotional state into seven categories: **Happy**, **Sad**, **Neutral**, **Surprise**, **Angry**, **Fear**, and **Disgust**, calculating confidence scores for each.
4. **Backend-as-a-Service (BaaS) for Web Apps**: Instead of locking this capability into a desktop-only script, the module exposes a lightweight REST API and an MJPEG video stream via **FastAPI** (or **Flask**). This simulates an AI microservice architecture where a **Node.js** backend or **React.js** frontend can fetch emotion telemetry asynchronously.

---

## 2. End-to-End System Architecture

```mermaid
flowchart TD
    subgraph ClientLayer ["Client Layer (Browser / React / Node.js)"]
        UI["React.js Frontend\n(or Developer Dashboard)"]
        Node["Node.js BFF\n(Backend-For-Frontend)"]
    end

    subgraph APILayer ["Web Server Layer (FastAPI / Flask)"]
        REST["GET /api/emotion\n(JSON Telemetry)"]
        Stream["GET /video_feed\n(MJPEG Multipart Stream)"]
        PostAPI["POST /api/analyze_frame\n(On-Demand Frame Analysis)"]
    end

    subgraph EngineLayer ["Core Engine Thread (camera_service.py)"]
        Webcam["cv2.VideoCapture(0)"] --> Flip["Horizontal Flip\ncv2.flip(frame, 1)"]
        Flip --> RGB["BGR to RGB Conversion\ncv2.cvtColor(...)"]
        RGB --> FaceMesh["MediaPipe Face Mesh\n(478 Landmarks Tracking)"]
        Flip --> FER["FER Emotion Classifier\n(Haar Cascade / CNN)"]
        FaceMesh --> HUD["Annotate Frame\n(Landmark Wireframe + HUD)"]
        FER --> HUD
        HUD --> StateLock["Thread-Safe State Buffer\n(Latest JSON & JPEG)"]
    end

    StateLock -.-> REST
    StateLock -.-> Stream
    REST --> UI
    REST --> Node
    Stream --> UI
```

### The Data Flow Lifecycle:
1. **Continuous Capture Loop**: A background daemon thread captures frames from the primary camera (`cv2.VideoCapture(0)`) at ~30 FPS.
2. **Mirror Transformation**: Raw frames from webcams are mirrored (`cv2.flip(frame, 1)`).
3. **Color Conversion**: OpenCV reads in **BGR** format; MediaPipe requires **RGB**. The conversion is performed prior to neural network inference.
4. **Decoupled Classification**: MediaPipe runs on every frame (~10 ms CPU latency). FER neural network evaluation runs every $N$ frames (default: every 3 frames) to prevent frame drops and keep the video feed at 30 FPS.
5. **Thread-Safe State Exposure**: The latest analysis and rendered frames are guarded by a thread lock (`threading.Lock()`), allowing web requests from FastAPI / Flask to read instant snapshots without blocking the camera thread.

---

## 3. File-by-File Breakdown

Here is what each file in the workspace does:

| File | Purpose |
| :--- | :--- |
| [`camera_service.py`](file:///Users/surajagrahari/Documents/Vishant/Capstone/camera_service.py) | **The Core Brain.** Manages the webcam capture thread, MediaPipe Face Mesh, FER classifier, HUD drawing, fallback simulation mode, and thread-safe data accessors. |
| [`app.py`](file:///Users/surajagrahari/Documents/Vishant/Capstone/app.py) | **FastAPI Server.** Exposes `GET /api/emotion`, `GET /video_feed`, `POST /api/analyze_frame`, Swagger UI (`/docs`), and an interactive Developer Dashboard (`/`). Includes full CORS support for React/Node. |
| [`app_flask.py`](file:///Users/surajagrahari/Documents/Vishant/Capstone/app_flask.py) | **Flask Alternative Server.** Provides the identical REST and streaming API using Flask and threaded request handling. |
| [`emotion_mirror_standalone.py`](file:///Users/surajagrahari/Documents/Vishant/Capstone/emotion_mirror_standalone.py) | **Desktop OpenCV GUI.** Runs directly in a native desktop window (`cv2.imshow`) with zero web servers required. Useful for local diagnostics. |
| [`requirements.txt`](file:///Users/surajagrahari/Documents/Vishant/Capstone/requirements.txt) | **Dependency Manifest.** Contains pinned dependencies: `opencv-python`, `mediapipe`, `fer`, `tensorflow`, `fastapi`, `uvicorn`, `flask`, `pydantic`. |
| [`face_landmarker.task`](file:///Users/surajagrahari/Documents/Vishant/Capstone/face_landmarker.task) | **MediaPipe Model Bundle.** Pre-trained binary model containing the 478-point landmark geometry graph used by the modern MediaPipe Tasks Vision API. |

---

## 4. Step-by-Step Setup on a Brand-New Machine

### Prerequisites:
- **Python**: Version 3.9, 3.10, 3.11, 3.12, or 3.14. (Check using `python3 --version` or `python --version`).
- **Git** (to clone or sync project files).
- **Webcam**: Built-in laptop webcam or external USB webcam.

---

### macOS Setup

1. **Open Terminal** and navigate to your project directory:
   ```bash
   cd /path/to/Capstone
   ```

2. **Create a clean Python virtual environment**:
   ```bash
   python3 -m venv venv
   source venv/bin/activate
   ```

3. **Install dependencies**:
   ```bash
   pip install --upgrade pip
   pip install -r requirements.txt
   ```
   > **Note on `setuptools` & `pkg_resources`**: Some versions of `fer` use `pkg_resources`. If you encounter an error mentioning `pkg_resources`, simply run:
   > ```bash
   > pip install "setuptools<70"
   > ```

4. **macOS Camera Permissions**:
   - The first time you launch OpenCV, macOS will prompt you to allow **Terminal** (or **VS Code** / **IDE**) to access the Camera in **System Settings > Privacy & Security > Camera**. Ensure permission is toggled **ON**.
   - The codebase includes `os.environ["OPENCV_AVFOUNDATION_SKIP_AUTH"] = "1"` to prevent AVFoundation threading deadlocks.

---

### Windows Setup

1. **Open PowerShell** (or Command Prompt) as Administrator and navigate to the directory:
   ```powershell
   cd C:\path\to\Capstone
   ```

2. **Create and activate virtual environment**:
   ```powershell
   python -m venv venv
   .\venv\Scripts\Activate.ps1
   ```
   *(If PowerShell blocks script execution, run: `Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser`)*

3. **Install dependencies**:
   ```powershell
   python -m pip install --upgrade pip
   pip install -r requirements.txt
   pip install "setuptools<70"
   ```

---

### Ubuntu / Linux Setup

1. **Open Terminal** and install system-level media libraries required by OpenCV:
   ```bash
   sudo apt update
   sudo apt install -y python3-dev python3-venv libgl1-mesa-glx libglib2.0-0 v4l-utils
   ```

2. **Create and activate virtual environment**:
   ```bash
   cd /path/to/Capstone
   python3 -m venv venv
   source venv/bin/activate
   ```

3. **Install dependencies**:
   ```bash
   pip install --upgrade pip
   pip install -r requirements.txt
   pip install "setuptools<70"
   ```

---

## 5. How to Run (3 Execution Modes)

Make sure your virtual environment is active before running any command (`source venv/bin/activate` or `.\venv\Scripts\Activate.ps1`).

### Mode 1: Modern FastAPI Server (Recommended)

This runs the high-performance async server on port **8000**:

```bash
python3 app.py
```

Once running, open your web browser:
- 📊 **Developer Dashboard**: [http://localhost:8000](http://localhost:8000)
- 📡 **REST API JSON**: [http://localhost:8000/api/emotion](http://localhost:8000/api/emotion)
- 🎥 **Live Video Stream**: [http://localhost:8000/video_feed](http://localhost:8000/video_feed)
- 📖 **Interactive Swagger UI**: [http://localhost:8000/docs](http://localhost:8000/docs)

---

### Mode 2: Alternative Flask Server

If your stack or team prefers Flask, run on port **5000**:

```bash
python3 app_flask.py
```

- 📡 **REST API Endpoint**: [http://localhost:5000/api/emotion](http://localhost:5000/api/emotion)
- 🎥 **Video Stream**: [http://localhost:5000/video_feed](http://localhost:5000/video_feed)

---

### Mode 3: Standalone Desktop OpenCV Window

If you want to test the camera, Face Mesh, and emotion detector in an instant desktop window without touching a browser or web server:

```bash
python3 emotion_mirror_standalone.py
```

- A native window titled **`Emotion Mirror - Standalone Prototype`** will pop up.
- To exit, press the **`q`** key or **`ESC`**.

---

## 6. REST API Documentation & Endpoints

### 1. `GET /api/emotion`
Returns the real-time emotion telemetry of the face currently in front of the camera.

#### HTTP Method:
`GET`

#### Example Response:
```json
{
  "status": "success",
  "face_detected": true,
  "dominant_emotion": "happy",
  "confidence": 0.92,
  "emotions": {
    "happy": 0.92,
    "neutral": 0.05,
    "surprise": 0.02,
    "sad": 0.01,
    "angry": 0.0,
    "fear": 0.0,
    "disgust": 0.0
  },
  "bounding_box": {
    "x": 240,
    "y": 160,
    "width": 190,
    "height": 190
  },
  "landmarks_count": 478,
  "timestamp": "2026-10-23T05:30:15.123456Z"
}
```

#### Field Explanations:
- `face_detected` (*boolean*): Indicates whether a face is actively in view.
- `dominant_emotion` (*string*): The highest-confidence emotion classification.
- `confidence` (*float 0.0 – 1.0*): Confidence score of the dominant emotion.
- `emotions` (*object*): Probability distribution across all 7 detectable emotions.
- `bounding_box` (*object*): Pixel coordinates (`x`, `y`, `width`, `height`) of the detected face.
- `landmarks_count` (*integer*): Total facial landmark vertices tracked (typically 468 or 478).
- `timestamp` (*string*): ISO 8601 UTC timestamp of frame capture.

---

### 2. `GET /video_feed`
Streams the live mirror feed with real-time facial mesh wireframes and an emotion status HUD overlaid on top.

- **Content-Type**: `multipart/x-mixed-replace; boundary=frame`
- **Usage in Web Frontends**: Renderable directly in any standard HTML `<img>` tag:
  ```html
  <img src="http://localhost:8000/video_feed" alt="Live Emotion Mirror" />
  ```

---

### 3. `POST /api/analyze_frame`
Allows client apps (React or Node.js) to upload an image frame (as Base64) to be analyzed on-demand without relying on the server's local webcam.

#### Request Body:
```json
{
  "image_base64": "data:image/jpeg;base64,/9j/4AAQSkZJRg..."
}
```

---

## 7. Integrating with Node.js & React.js

### React.js Frontend Component (`EmotionMirror.jsx`)

Below is a complete, production-ready React component demonstrating how to render the video stream and poll the emotion telemetry:

```jsx
import React, { useState, useEffect } from 'react';

export default function EmotionMirror() {
  const [emotionData, setEmotionData] = useState(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    // Poll the Python FastAPI backend every 250 milliseconds
    const pollInterval = setInterval(async () => {
      try {
        const response = await fetch('http://localhost:8000/api/emotion');
        if (response.ok) {
          const data = await response.json();
          setEmotionData(data);
          setIsConnected(true);
        }
      } catch (err) {
        setIsConnected(false);
        console.error('Emotion Mirror backend unreachable:', err);
      }
    }, 250);

    return () => clearInterval(pollInterval);
  }, []);

  return (
    <div style={{ padding: '24px', fontFamily: 'sans-serif', maxWidth: '700px' }}>
      <h1>🎭 Emotion Mirror</h1>
      <p>Backend Status: <strong>{isConnected ? '🟢 Online' : '🔴 Disconnected'}</strong></p>

      {/* Live Video Feed */}
      <div style={{ position: 'relative', width: '640px', height: '480px', borderRadius: '12px', overflow: 'hidden' }}>
        <img
          src="http://localhost:8000/video_feed"
          alt="Live Mirror"
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
      </div>

      {/* Emotion Telemetry Display */}
      {emotionData && (
        <div style={{ marginTop: '20px', padding: '16px', background: '#f1f5f9', borderRadius: '8px' }}>
          <h2>Detected Emotion: <span style={{ color: '#0284c7' }}>{emotionData.dominant_emotion.toUpperCase()}</span></h2>
          <p>Confidence: {(emotionData.confidence * 100).toFixed(1)}%</p>
          <p>Landmarks Tracked: {emotionData.landmarks_count}</p>
        </div>
      )}
    </div>
  );
}
```

---

### Node.js / Express Gateway / Proxy (`server.js`)

If you want Node.js to act as a Backend-For-Frontend (BFF) proxy to fetch data from Python:

```javascript
const express = require('express');
const axios = require('axios');
const cors = require('cors');

const app = express();
app.use(cors());

const PYTHON_API = 'http://localhost:8000/api/emotion';

app.get('/api/user-emotion', async (req, res) => {
  try {
    const pythonResponse = await axios.get(PYTHON_API, { timeout: 1500 });
    // You can persist to MongoDB/PostgreSQL or trigger business logic here
    res.json({
      success: true,
      data: pythonResponse.data,
      received_at: new Date().toISOString()
    });
  } catch (error) {
    res.status(503).json({
      success: false,
      error: 'Python Emotion Mirror AI service is currently unavailable.'
    });
  }
});

app.listen(3001, () => {
  console.log('🚀 Node.js gateway listening on http://localhost:3001');
});
```

---

## 8. Engineering Design Decisions & Gotchas Solved

### 1. Mirror Flipping
Webcams record standard perspective; when looking at a screen, this creates an unsettling inverted feeling. `cv2.flip(frame, 1)` applies a horizontal flip so the movement feels natural and intuitive.

### 2. Multi-Threading & 30 FPS Performance
Running deep learning emotion classification on every frame can cause the feed to drop from 30 FPS to 3 FPS. The engine decouples video capture from FER inference:
- MediaPipe runs on every frame (~10 ms).
- FER runs every 3 frames (~100 ms).
- Shared memory is protected using Python's `threading.Lock()` to prevent race conditions.

### 3. Fail-Safe Synthetic Simulation Mode
If the server is started on a machine without a physical webcam (e.g., a cloud VM, Docker container, or CI/CD test runner), the engine **does not crash**. Instead, it generates a synthetic animated face with mock telemetry so all endpoints (`GET /api/emotion` and `GET /video_feed`) continue serving valid data.

### 4. Hybrid MediaPipe Architecture
MediaPipe recently upgraded its Python packages from the legacy `mp.solutions.face_mesh` API to the modern `mediapipe.tasks.python.vision.FaceLandmarker` architecture. `camera_service.py` is written with dynamic auto-detection:
- If legacy `mp.solutions` is present, it uses it.
- If modern `mediapipe.tasks` is present, it loads `face_landmarker.task` seamlessly.

### 5. Self-Healing OpenCV Cascades
In modern `opencv-python` wheels, the Haar cascade XML files are sometimes omitted from `cv2/data/`. `camera_service.py` detects this on startup and automatically copies the cascade XML bundled with `fer` directly into `cv2/data/`, resolving the notorious OpenCV persistence crash without user intervention.

---

## 9. Troubleshooting & Frequently Asked Questions

| Symptom / Error | Root Cause | Solution |
| :--- | :--- | :--- |
| `ModuleNotFoundError: No module named 'pkg_resources'` | Newer `setuptools` (v70+) removed `pkg_resources`. | Run: `pip install "setuptools<70"` |
| `OpenCV: not authorized to capture video` | macOS camera permissions not granted to Terminal / IDE. | Go to **macOS Settings > Privacy & Security > Camera** and allow your terminal/editor app. |
| `AttributeError: module 'mediapipe' has no attribute 'solutions'` | Modern MediaPipe (1.x+) moved to `mediapipe.tasks`. | Our code handles this automatically using `face_landmarker.task`. |
| `Address already in use: 8000` | Another process is already running on port 8000. | Kill the process with `lsof -ti:8000 \| xargs kill -9` or change the port in `app.py` to `8001`. |
| `CORS Error: No 'Access-Control-Allow-Origin' header` | Browser security blocking React on port 3000 from accessing port 8000. | `CORSMiddleware` in `app.py` is configured with `allow_origins=["*"]`. Ensure you are querying `app.py`. |
| Camera shows black screen or simulation | Another app (Zoom, Teams, FaceTime) is locking the webcam. | Close any app using the camera; OpenCV will automatically acquire the camera on the next frame. |

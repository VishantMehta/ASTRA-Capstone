"""
Emotion Mirror - Flask REST API & Streaming Server
===================================================
Alternative Flask implementation wrapping the EmotionMirror
OpenCV/MediaPipe/FER engine.

Endpoints:
- GET  /api/emotion  -> Returns detected emotion and confidence as JSON
- GET  /video_feed   -> Live MJPEG stream of the mirror feed
- GET  /             -> Status & overview
"""

import time
from flask import Flask, jsonify, Response, request
from camera_service import EmotionMirror

app = Flask(__name__)

# Initialize EmotionMirror engine
mirror = EmotionMirror(camera_index=0, emotion_interval=3, use_mtcnn=False)
mirror.start()


@app.after_request
def after_request(response):
    """Enable CORS so React/Node.js can consume endpoints from any origin."""
    response.headers.add("Access-Control-Allow-Origin", "*")
    response.headers.add("Access-Control-Allow-Headers", "Content-Type,Authorization")
    response.headers.add("Access-Control-Allow-Methods", "GET,PUT,POST,DELETE,OPTIONS")
    return response


@app.route("/api/emotion", methods=["GET"])
def get_emotion():
    """
    REST API Endpoint: Returns current dominant emotion and probabilities as JSON.
    Simulates sending data to Node.js / React.js.
    """
    data = mirror.get_latest_emotion()
    return jsonify(data)


def generate_frames():
    """Generator for MJPEG video stream."""
    while True:
        frame_bytes = mirror.get_jpeg_frame()
        if frame_bytes is None:
            time.sleep(0.03)
            continue
        yield (b'--frame\r\n'
               b'Content-Type: image/jpeg\r\n\r\n' + frame_bytes + b'\r\n')
        time.sleep(0.03)


@app.route("/video_feed", methods=["GET"])
def video_feed():
    """MJPEG Live Video Stream for browser or React <img> tag."""
    return Response(
        generate_frames(),
        mimetype="multipart/x-mixed-replace; boundary=frame"
    )


@app.route("/", methods=["GET"])
def index():
    return jsonify({
        "service": "Emotion Mirror Flask Backend",
        "status": "online",
        "endpoints": {
            "emotion_api": "/api/emotion",
            "video_stream": "/video_feed"
        }
    })


if __name__ == "__main__":
    try:
        print("\n" + "=" * 60)
        print("🎭 Starting Emotion Mirror Flask Server")
        print("📍 REST Endpoint : http://localhost:5000/api/emotion")
        print("📍 Video Stream  : http://localhost:5000/video_feed")
        print("=" * 60 + "\n")
        app.run(host="0.0.0.0", port=5000, threaded=True)
    finally:
        mirror.stop()

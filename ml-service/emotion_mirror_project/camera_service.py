"""
Emotion Mirror Core Module
===========================
Handles:
- Webcam frame acquisition via OpenCV (cv2.VideoCapture(0))
- Horizontal frame flip for natural 'mirror' effect (cv2.flip(frame, 1))
- MediaPipe Face Mesh processing (BGR -> RGB) & facial landmark rendering
  (Supports both legacy mp.solutions and modern mediapipe.tasks)
- Facial Expression Recognition (FER) for emotion classification
- Thread-safe frame and emotion state storage for REST API consumption
"""

import os
import cv2
import threading
import time
import math
import shutil
import urllib.request
import numpy as np
from datetime import datetime
from typing import Dict, Any, Optional, Tuple

# Avoid macOS AVFoundation authorization threading issues
os.environ["OPENCV_AVFOUNDATION_SKIP_AUTH"] = "1"


# Try importing MediaPipe
try:
    import mediapipe as mp
except ImportError:
    mp = None

# Ensure haarcascade XML is available for OpenCV face detection if needed by FER
try:
    cv2_cascade_dir = cv2.data.haarcascades
    target_xml = os.path.join(cv2_cascade_dir, "haarcascade_frontalface_default.xml")
    if not os.path.exists(target_xml):
        import fer
        fer_xml = os.path.join(os.path.dirname(fer.__file__), "data", "haarcascade_frontalface_default.xml")
        if os.path.exists(fer_xml):
            os.makedirs(cv2_cascade_dir, exist_ok=True)
            shutil.copy(fer_xml, target_xml)
except Exception:
    pass

# Try importing FER (supports fer>=22 and fer>=25 package structures)
try:
    from fer import FER
except (ImportError, ModuleNotFoundError):
    try:
        from fer.fer import FER
    except Exception:
        FER = None


class EmotionMirror:
    """
    Core engine managing the webcam capture loop, MediaPipe Face Mesh,
    and FER emotion detection.
    """

    def __init__(self, camera_index: int = 0, emotion_interval: int = 3, use_mtcnn: bool = False):
        """
        :param camera_index: Webcam device index (default: 0)
        :param emotion_interval: Run FER every N frames to maintain high video FPS (default: 3)
        :param use_mtcnn: If False, uses OpenCV Haar cascade which is real-time fast.
                          If True, uses MTCNN (higher accuracy, heavier computation).
        """
        self.camera_index = camera_index
        self.emotion_interval = emotion_interval
        self.use_mtcnn = use_mtcnn

        # Video capture & thread control
        self.cap: Optional[cv2.VideoCapture] = None
        self.is_running = False
        self.thread: Optional[threading.Thread] = None
        self.lock = threading.Lock()

        # Shared state for REST API & video streaming
        self.latest_raw_frame: Optional[np.ndarray] = None
        self.latest_annotated_frame: Optional[np.ndarray] = None
        self.latest_emotion_data: Dict[str, Any] = {
            "status": "initializing",
            "face_detected": False,
            "dominant_emotion": "neutral",
            "confidence": 0.0,
            "emotions": {
                "angry": 0.0,
                "disgust": 0.0,
                "fear": 0.0,
                "happy": 0.0,
                "sad": 0.0,
                "surprise": 0.0,
                "neutral": 1.0
            },
            "bounding_box": None,
            "landmarks_count": 0,
            "timestamp": datetime.utcnow().isoformat() + "Z"
        }

        # Initialize MediaPipe Face Mesh (Auto-adapts to legacy mp.solutions or modern mp.tasks)
        self.use_legacy_mesh = False
        self.face_mesh = None
        self.face_landmarker = None

        if mp is not None:
            if hasattr(mp, 'solutions') and hasattr(mp.solutions, 'face_mesh'):
                self.use_legacy_mesh = True
                self.mp_face_mesh = mp.solutions.face_mesh
                self.mp_drawing = mp.solutions.drawing_utils
                self.mp_drawing_styles = mp.solutions.drawing_styles
                self.face_mesh = self.mp_face_mesh.FaceMesh(
                    max_num_faces=1,
                    refine_landmarks=True,
                    min_detection_confidence=0.5,
                    min_tracking_confidence=0.5
                )
            else:
                try:
                    from mediapipe.tasks import python as mp_python
                    from mediapipe.tasks.python import vision as mp_vision

                    model_dir = os.path.dirname(os.path.abspath(__file__))
                    model_path = os.path.join(model_dir, "face_landmarker.task")
                    if not os.path.exists(model_path):
                        print("📥 Downloading MediaPipe face_landmarker.task model asset...")
                        url = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task"
                        urllib.request.urlretrieve(url, model_path)

                    base_options = mp_python.BaseOptions(model_asset_path=model_path)
                    options = mp_vision.FaceLandmarkerOptions(
                        base_options=base_options,
                        output_face_blendshapes=False,
                        output_facial_transformation_matrixes=False,
                        num_faces=1
                    )
                    self.face_landmarker = mp_vision.FaceLandmarker.create_from_options(options)
                    self.mp_drawing = mp_vision.drawing_utils
                    self.mp_drawing_styles = mp_vision.drawing_styles
                    self.mp_connections = mp_vision.FaceLandmarksConnections
                except Exception as e:
                    print(f"⚠️ Warning initializing MediaPipe FaceLandmarker: {e}")
        else:
            print("⚠️ Warning: mediapipe not found. Facial landmarks will be disabled.")

        # Initialize FER Detector
        if FER is not None:
            try:
                self.fer_detector = FER(mtcnn=self.use_mtcnn)
            except Exception as e:
                print(f"⚠️ Warning initializing FER: {e}")
                self.fer_detector = None
        else:
            self.fer_detector = None
            print("⚠️ Warning: fer library not found. Emotion classification will be disabled.")

        self.frame_counter = 0

    def start(self):
        """Starts the background capture and processing loop."""
        if self.is_running:
            return

        self.is_running = True
        self.thread = threading.Thread(target=self._capture_loop, daemon=True)
        self.thread.start()
        print(f"✅ Emotion Mirror capture loop started on camera index {self.camera_index}")

    def stop(self):
        """Stops the capture loop and releases the webcam."""
        self.is_running = False
        if self.thread and self.thread.is_alive():
            self.thread.join(timeout=2.0)
        if self.cap and self.cap.isOpened():
            self.cap.release()
            self.cap = None
        print("🛑 Emotion Mirror capture loop stopped.")

    def _open_camera(self) -> bool:
        """Attempts to open the specified camera index."""
        if self.cap is not None and self.cap.isOpened():
            return True

        self.cap = cv2.VideoCapture(self.camera_index)
        if self.cap.isOpened():
            self.cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
            self.cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
            self.cap.set(cv2.CAP_PROP_FPS, 30)
            return True
        return False

    def _generate_fallback_frame(self, text_msg: str = "Webcam Inactive (Simulated Feed)") -> np.ndarray:
        """
        Creates a simulated mirror frame if the physical webcam is unavailable
        (e.g., inside headless server or camera permission pending).
        """
        img = np.zeros((480, 640, 3), dtype=np.uint8)
        for y in range(480):
            img[y, :, 0] = int(25 + 20 * (y / 480))
            img[y, :, 1] = int(25 + 30 * (y / 480))
            img[y, :, 2] = int(40 + 40 * (y / 480))

        t = time.time()
        cx = int(320 + 30 * math.sin(t * 1.5))
        cy = int(240 + 15 * math.cos(t * 1.5))
        cv2.circle(img, (cx, cy), 90, (180, 180, 240), 2)
        cv2.circle(img, (cx - 30, cy - 20), 8, (120, 220, 120), -1)
        cv2.circle(img, (cx + 30, cy - 20), 8, (120, 220, 120), -1)
        cv2.ellipse(img, (cx, cy + 25), (40, 25), 0, 0, 180, (100, 200, 255), 3)

        cv2.putText(img, text_msg, (40, 50),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 255, 255), 2, cv2.LINE_AA)
        cv2.putText(img, "Synthetic Prototype Mode", (40, 85),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.55, (200, 200, 200), 1, cv2.LINE_AA)

        return img

    def _capture_loop(self):
        """Continuously captures frames, runs Face Mesh and FER, and updates state."""
        while self.is_running:
            camera_available = self._open_camera()

            if not camera_available:
                sim_frame = self._generate_fallback_frame()
                with self.lock:
                    self.latest_raw_frame = sim_frame.copy()
                    self.latest_annotated_frame = sim_frame.copy()
                    self.latest_emotion_data = {
                        "status": "camera_unavailable_simulation",
                        "face_detected": True,
                        "dominant_emotion": "happy",
                        "confidence": 0.88,
                        "emotions": {
                            "happy": 0.88,
                            "neutral": 0.08,
                            "surprise": 0.04,
                            "sad": 0.0,
                            "angry": 0.0,
                            "fear": 0.0,
                            "disgust": 0.0
                        },
                        "bounding_box": {"x": 230, "y": 150, "width": 180, "height": 180},
                        "landmarks_count": 478,
                        "timestamp": datetime.utcnow().isoformat() + "Z"
                    }
                time.sleep(0.05)
                continue

            success, frame = self.cap.read()
            if not success or frame is None:
                time.sleep(0.02)
                continue

            # Requirement 1: Flip horizontally for mirror effect
            mirror_frame = cv2.flip(frame, 1)
            display_frame = mirror_frame.copy()
            h, w, _ = mirror_frame.shape

            # Requirement 2: Convert BGR to RGB for MediaPipe processing
            rgb_frame = cv2.cvtColor(mirror_frame, cv2.COLOR_BGR2RGB)
            landmarks_found = False
            landmarks_count = 0

            # MediaPipe Face Mesh / Face Landmarker processing
            if self.face_mesh is not None and self.use_legacy_mesh:
                rgb_frame.flags.writeable = False
                results = self.face_mesh.process(rgb_frame)
                rgb_frame.flags.writeable = True

                if results.multi_face_landmarks:
                    landmarks_found = True
                    for face_landmarks in results.multi_face_landmarks:
                        landmarks_count = len(face_landmarks.landmark)
                        self.mp_drawing.draw_landmarks(
                            image=display_frame,
                            landmark_list=face_landmarks,
                            connections=self.mp_face_mesh.FACEMESH_TESSELLATION,
                            landmark_drawing_spec=None,
                            connection_drawing_spec=self.mp_drawing_styles.get_default_face_mesh_tessellation_style()
                        )
                        self.mp_drawing.draw_landmarks(
                            image=display_frame,
                            landmark_list=face_landmarks,
                            connections=self.mp_face_mesh.FACEMESH_CONTOURS,
                            landmark_drawing_spec=None,
                            connection_drawing_spec=self.mp_drawing_styles.get_default_face_mesh_contours_style()
                        )
            elif self.face_landmarker is not None and mp is not None:
                try:
                    mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_frame)
                    results = self.face_landmarker.detect(mp_image)
                    if results and results.face_landmarks:
                        landmarks_found = True
                        for face_landmarks in results.face_landmarks:
                            landmarks_count = len(face_landmarks)
                            self.mp_drawing.draw_landmarks(
                                display_frame,
                                face_landmarks,
                                self.mp_connections.FACE_LANDMARKS_TESSELATION,
                                landmark_drawing_spec=None,
                                connection_drawing_spec=self.mp_drawing_styles.get_default_face_mesh_tesselation_style()
                            )
                            self.mp_drawing.draw_landmarks(
                                display_frame,
                                face_landmarks,
                                self.mp_connections.FACE_LANDMARKS_CONTOURS,
                                landmark_drawing_spec=None,
                                connection_drawing_spec=self.mp_drawing_styles.get_default_face_mesh_contours_style()
                            )
                except Exception as e:
                    pass

            # Requirement 3: FER Emotion Classification
            self.frame_counter += 1
            if self.frame_counter % self.emotion_interval == 0 and self.fer_detector is not None:
                try:
                    detected_faces = self.fer_detector.detect_emotions(mirror_frame)
                    if detected_faces:
                        primary_face = detected_faces[0]
                        box = primary_face.get("box", [0, 0, 0, 0])
                        emotions_dict = primary_face.get("emotions", {})

                        if emotions_dict:
                            dominant_emotion = max(emotions_dict, key=emotions_dict.get)
                            confidence = float(emotions_dict[dominant_emotion])

                            with self.lock:
                                self.latest_emotion_data = {
                                    "status": "success",
                                    "face_detected": True,
                                    "dominant_emotion": dominant_emotion,
                                    "confidence": round(confidence, 3),
                                    "emotions": {k: round(float(v), 3) for k, v in emotions_dict.items()},
                                    "bounding_box": {
                                        "x": int(box[0]),
                                        "y": int(box[1]),
                                        "width": int(box[2]),
                                        "height": int(box[3])
                                    },
                                    "landmarks_count": landmarks_count,
                                    "timestamp": datetime.utcnow().isoformat() + "Z"
                                }
                    else:
                        with self.lock:
                            self.latest_emotion_data["face_detected"] = landmarks_found
                            self.latest_emotion_data["landmarks_count"] = landmarks_count
                            self.latest_emotion_data["timestamp"] = datetime.utcnow().isoformat() + "Z"
                except Exception as e:
                    pass

            # Draw HUD Overlay on Display Frame
            with self.lock:
                current_data = self.latest_emotion_data.copy()

            self._draw_hud(display_frame, current_data)

            with self.lock:
                self.latest_raw_frame = mirror_frame
                self.latest_annotated_frame = display_frame

            time.sleep(0.01)

    def _draw_hud(self, frame: np.ndarray, data: Dict[str, Any]):
        """Draws visual HUD info (emotion badge, confidence bar, bounding box) on the frame."""
        h, w, _ = frame.shape
        dominant = data.get("dominant_emotion", "neutral").upper()
        confidence = data.get("confidence", 0.0)
        face_detected = data.get("face_detected", False)

        emotion_colors = {
            "HAPPY": (40, 200, 70),
            "SAD": (210, 120, 30),
            "ANGRY": (50, 50, 240),
            "SURPRISE": (30, 210, 240),
            "FEAR": (180, 50, 180),
            "DISGUST": (50, 140, 120),
            "NEUTRAL": (180, 180, 180)
        }
        color = emotion_colors.get(dominant, (200, 200, 200))

        bbox = data.get("bounding_box")
        if bbox and face_detected:
            x, y, bw, bh = bbox["x"], bbox["y"], bbox["width"], bbox["height"]
            cv2.rectangle(frame, (x, y), (x + bw, y + bh), color, 2)
            cv2.putText(frame, f"{dominant} ({int(confidence * 100)}%)",
                        (x, max(25, y - 10)), cv2.FONT_HERSHEY_SIMPLEX, 0.65, color, 2, cv2.LINE_AA)

        overlay = frame.copy()
        cv2.rectangle(overlay, (15, 15), (320, 105), (20, 20, 20), -1)
        cv2.addWeighted(overlay, 0.75, frame, 0.25, 0, frame)
        cv2.rectangle(frame, (15, 15), (320, 105), color, 2)

        cv2.putText(frame, "EMOTION MIRROR HUD", (30, 40),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5, (160, 160, 160), 1, cv2.LINE_AA)

        status_text = f"{dominant} : {int(confidence * 100)}%" if face_detected else "NO FACE DETECTED"
        cv2.putText(frame, status_text, (30, 70),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.75, color, 2, cv2.LINE_AA)

        bar_width = int(260 * confidence)
        cv2.rectangle(frame, (30, 85), (290, 93), (50, 50, 50), -1)
        if bar_width > 0 and face_detected:
            cv2.rectangle(frame, (30, 85), (30 + bar_width, 93), color, -1)

    def get_latest_emotion(self) -> Dict[str, Any]:
        """Thread-safe getter for the latest emotion data."""
        with self.lock:
            return self.latest_emotion_data.copy()

    def get_jpeg_frame(self) -> Optional[bytes]:
        """Encodes the latest annotated mirror frame into JPEG for MJPEG HTTP streaming."""
        with self.lock:
            if self.latest_annotated_frame is None:
                return None
            frame = self.latest_annotated_frame.copy()

        ret, buffer = cv2.imencode('.jpg', frame, [cv2.IMWRITE_JPEG_QUALITY, 80])
        if ret:
            return buffer.tobytes()
        return None

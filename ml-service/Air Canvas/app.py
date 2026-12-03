import atexit
import os
import threading
import time
from typing import List, Optional, Tuple

import cv2
import numpy as np
from flask import Flask, Response, jsonify, render_template

try:
    import mediapipe as mp
    if not hasattr(mp, "solutions") or not hasattr(mp.solutions, "hands"):
        raise AttributeError("MediaPipe is missing the solutions API")
except Exception as exc:
    raise RuntimeError(
        "MediaPipe is not installed correctly. Reinstall it with:\n"
        "python -m pip install --force-reinstall mediapipe==0.10.14\n"
        "python -m pip install \"protobuf<5\""
    ) from exc


class OneEuroFilter:
    """Smooths jitter when the fingertip is slow, with little lag when it is fast."""

    def __init__(self, min_cutoff: float = 1.2, beta: float = 0.012, d_cutoff: float = 1.0) -> None:
        self.min_cutoff = min_cutoff
        self.beta = beta
        self.d_cutoff = d_cutoff
        self.reset()

    def reset(self) -> None:
        self._x: Optional[np.ndarray] = None
        self._dx = np.zeros(2)
        self._t = 0.0

    @staticmethod
    def _alpha(cutoff: float, dt: float) -> float:
        return 1.0 / (1.0 + 1.0 / (2.0 * np.pi * cutoff * dt))

    def __call__(self, point: Tuple[float, float], t: float) -> Tuple[int, int]:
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
        return int(round(self._x[0])), int(round(self._x[1]))


class AirDrawingEngine:
    def __init__(self) -> None:
        self.base_dir = os.path.dirname(os.path.abspath(__file__))
        self.output_dir = os.path.join(self.base_dir, "outputs")
        os.makedirs(self.output_dir, exist_ok=True)
        self.colors: List[Tuple[str, Tuple[int, int, int]]] = [
            ("Black", (0, 0, 0)),
            ("Red", (0, 0, 255)),
            ("Green", (0, 180, 0)),
            ("Blue", (255, 70, 0)),
            ("Yellow", (0, 220, 220)),
            ("Magenta", (220, 0, 220)),
        ]
        self.brush_sizes = [4, 8, 16]
        self.brush_labels = ["S", "M", "L"]
        self.actions = ["Save", "Clear"]
        self.selected_color_idx = 0
        self.selected_brush_idx = 1
        self.prev_point: Optional[Tuple[int, int]] = None
        self.canvas: Optional[np.ndarray] = None
        self.last_error: Optional[str] = None
        self.action_status = "Ready"
        self._last_action_time = 0.0
        self.last_frame: Optional[np.ndarray] = None
        self.mode = "No hand"
        self._filter = OneEuroFilter()
        self._lost_frames = 0
        self._clear_since: Optional[float] = None
        self._hover_idx: Optional[int] = None
        self._hover_since = 0.0

        self._lock = threading.Lock()
        self._cap: Optional[cv2.VideoCapture] = None
        self._hands = mp.solutions.hands.Hands(
            max_num_hands=1,
            model_complexity=1,
            min_detection_confidence=0.6,
            min_tracking_confidence=0.6,
        )
        self._draw = mp.solutions.drawing_utils
        self._connections = mp.solutions.hands.HAND_CONNECTIONS

    def _finger_up(self, lm, tip: int, pip: int) -> bool:
        # Compare distances from the wrist so a tilted hand is still read correctly.
        def dist(i: int) -> float:
            return float(np.hypot(lm[i].x - lm[0].x, lm[i].y - lm[0].y))

        return dist(tip) > dist(pip) * 1.12

    def _end_stroke(self) -> None:
        self.prev_point = None
        self._filter.reset()

    def _ensure_camera(self) -> bool:
        if self._cap is not None and self._cap.isOpened():
            return True

        backend = cv2.CAP_DSHOW if os.name == "nt" else 0
        self._cap = cv2.VideoCapture(0, backend)
        if not self._cap.isOpened():
            self.last_error = "Webcam not available. Close other camera apps and restart."
            return False

        self._cap.set(cv2.CAP_PROP_FRAME_WIDTH, 1280)
        self._cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 720)
        self.last_error = None
        return True

    def _toolbar(self, frame: np.ndarray) -> None:
        h, w = frame.shape[:2]
        toolbar_h = int(h * 0.15)
        total = len(self.colors) + len(self.brush_sizes) + len(self.actions)
        btn_w = max(1, w // total)
        overlay = frame.copy()
        cv2.rectangle(overlay, (0, 0), (w, toolbar_h), (28, 20, 18), -1)
        cv2.addWeighted(overlay, 0.7, frame, 0.3, 0, frame)
        cy = toolbar_h // 2
        radius = int(min(btn_w, toolbar_h) * 0.30)
        white = (255, 255, 255)

        for idx in range(total):
            cx = idx * btn_w + btn_w // 2
            brush = idx - len(self.colors)
            if idx < len(self.colors):
                cv2.circle(frame, (cx, cy), radius, self.colors[idx][1], -1, cv2.LINE_AA)
                cv2.circle(frame, (cx, cy), radius, (200, 200, 200), 1, cv2.LINE_AA)
                if idx == self.selected_color_idx:
                    cv2.circle(frame, (cx, cy), radius + 6, white, 3, cv2.LINE_AA)
            elif brush < len(self.brush_sizes):
                cv2.circle(frame, (cx, cy), self.brush_sizes[brush], white, -1, cv2.LINE_AA)
                if brush == self.selected_brush_idx:
                    cv2.circle(frame, (cx, cy), radius + 6, white, 2, cv2.LINE_AA)
            else:
                label = self.actions[brush - len(self.brush_sizes)]
                (tw, th), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.65, 2)
                cv2.putText(frame, label, (cx - tw // 2, cy + th // 2),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.65, white, 2, cv2.LINE_AA)

    def _reset_canvas(self) -> None:
        if self.canvas is not None:
            self.canvas[:] = 255
        self._end_stroke()

    def _handle_toolbar_selection(self, idx: int) -> None:
        if idx < len(self.colors):
            self.selected_color_idx = idx
            self.action_status = f"Color: {self.colors[idx][0]}"
            return

        if idx < len(self.colors) + len(self.brush_sizes):
            brush_idx = idx - len(self.colors)
            self.selected_brush_idx = brush_idx
            self.action_status = f"Brush: {self.brush_labels[brush_idx]}"
            return

        if idx == len(self.colors) + len(self.brush_sizes):
            filename = self.save_snapshot()
            self.action_status = f"Saved {filename}" if filename else "Save failed"
            return

        if idx == len(self.colors) + len(self.brush_sizes) + 1:
            self._reset_canvas()
            self.action_status = "Canvas cleared"
            return

    def save_snapshot(self) -> Optional[str]:
        image = self.canvas if self.canvas is not None else self.last_frame
        if image is None:
            return None
        ts = time.strftime("%Y%m%d_%H%M%S")
        filename = f"drawing_{ts}.png"
        full_path = os.path.join(self.output_dir, filename)
        ok = cv2.imwrite(full_path, image)
        return full_path if ok else None

    def clear_canvas(self) -> None:
        self._reset_canvas()
        self.action_status = "Canvas cleared"

    def _process(self, frame: np.ndarray) -> np.ndarray:
        frame = cv2.flip(frame, 1)
        h, w = frame.shape[:2]

        if self.canvas is None or self.canvas.shape[:2] != (h, w):
            self.canvas = np.full((h, w, 3), 255, dtype=np.uint8)
            self.prev_point = None

        toolbar_h = int(h * 0.15)
        total_buttons = len(self.colors) + len(self.brush_sizes) + len(self.actions)
        btn_w = max(1, w // total_buttons)

        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        results = self._hands.process(rgb)

        now = time.monotonic()
        cursor = None

        if results.multi_hand_landmarks:
            hand = results.multi_hand_landmarks[0]
            lm = hand.landmark
            self._lost_frames = 0

            x, y = self._filter((lm[8].x * w, lm[8].y * h), now)
            cursor = (x, y)

            index_up = self._finger_up(lm, 8, 6)
            middle_up = self._finger_up(lm, 12, 10)
            ring_up = self._finger_up(lm, 16, 14)
            pinky_up = self._finger_up(lm, 20, 18)
            open_hand = index_up and middle_up and ring_up and pinky_up

            if not open_hand:
                self._clear_since = None
            if not (y < toolbar_h and index_up and not middle_up):
                self._hover_idx = None

            if open_hand:
                # Must be held, so a passing open hand does not wipe the drawing.
                self.prev_point = None
                if self._clear_since is None:
                    self._clear_since = now
                if now - self._clear_since >= 1.0:
                    self.clear_canvas()
                    self.mode = "Cleared"
                else:
                    self.mode = "Hold to clear"
            elif y < toolbar_h:
                self.mode = "Selecting"
                self.prev_point = None
                if index_up and not middle_up:
                    idx = min(x // btn_w, total_buttons - 1)
                    if idx != self._hover_idx:
                        self._hover_idx, self._hover_since = idx, now
                    elif now - self._hover_since >= 0.4 and self._last_action_time != self._hover_since:
                        # Fires once per visit to a button.
                        self._handle_toolbar_selection(idx)
                        self._last_action_time = self._hover_since
            elif index_up and not middle_up:
                self.mode = "Drawing"
                start = self.prev_point or (x, y)
                cv2.line(
                    self.canvas,
                    start,
                    (x, y),
                    self.colors[self.selected_color_idx][1],
                    self.brush_sizes[self.selected_brush_idx],
                    cv2.LINE_AA,
                )
                self.prev_point = (x, y)
            elif index_up and middle_up:
                self.mode = "Erasing"
                start = self.prev_point or (x, y)
                cv2.line(self.canvas, start, (x, y), (255, 255, 255), 56, cv2.LINE_AA)
                self.prev_point = (x, y)
            else:
                self.mode = "Paused"
                self.prev_point = None

            self._draw.draw_landmarks(
                frame,
                hand,
                self._connections,
                self._draw.DrawingSpec(color=(80, 255, 100), thickness=2, circle_radius=2),
                self._draw.DrawingSpec(color=(40, 40, 255), thickness=1, circle_radius=2),
            )
        else:
            # Keep the stroke alive through brief tracking dropouts.
            self._lost_frames += 1
            if self._lost_frames > 4:
                self._end_stroke()
                self._clear_since = None
                self._hover_idx = None
                self.mode = "No hand"

        # Paint only the inked pixels, so colours stay solid and the video is not washed out.
        ink = 255 - self.canvas.min(axis=2)
        alpha = (ink.astype(np.float32) / 255.0)
        alpha[np.all(self.canvas == 0, axis=2)] = 1.0
        alpha = alpha[..., None]
        blended = (frame * (1 - alpha) + self.canvas * alpha).astype(np.uint8)
        if cursor is not None:
            erasing = self.mode == "Erasing"
            cv2.circle(blended, cursor, 28 if erasing else self.brush_sizes[self.selected_brush_idx] // 2 + 6,
                       (255, 255, 255) if erasing else self.colors[self.selected_color_idx][1], 2, cv2.LINE_AA)
        # Draw toolbar after compositing so controls stay clearly visible.
        self._toolbar(blended)
        self.last_frame = blended.copy()
        return blended

    def next_jpeg(self) -> bytes:
        with self._lock:
            if not self._ensure_camera():
                fallback = np.zeros((720, 1280, 3), dtype=np.uint8)
                msg = self.last_error or "Camera not available"
                cv2.putText(
                    fallback,
                    msg,
                    (40, 360),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    1,
                    (0, 0, 255),
                    2,
                    cv2.LINE_AA,
                )
                ok, buf = cv2.imencode(".jpg", fallback)
                return buf.tobytes() if ok else b""

            ok, frame = self._cap.read()
            if not ok:
                self.last_error = "Failed to read webcam frame."
                fallback = np.zeros((720, 1280, 3), dtype=np.uint8)
                cv2.putText(
                    fallback,
                    self.last_error,
                    (40, 360),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    1,
                    (0, 0, 255),
                    2,
                    cv2.LINE_AA,
                )
                ok, buf = cv2.imencode(".jpg", fallback)
                return buf.tobytes() if ok else b""

            out = self._process(frame)
            ok, buf = cv2.imencode(".jpg", out)
            return buf.tobytes() if ok else b""

    def stop(self) -> None:
        with self._lock:
            if self._cap is not None:
                self._cap.release()
                self._cap = None
            self._hands.close()


engine = AirDrawingEngine()
app = Flask(__name__)
app.config["TEMPLATES_AUTO_RELOAD"] = True
app.config["SEND_FILE_MAX_AGE_DEFAULT"] = 0


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/video_feed")
def video_feed():
    def generate():
        while True:
            frame = engine.next_jpeg()
            yield (
                b"--frame\r\n"
                b"Content-Type: image/jpeg\r\n\r\n" + frame + b"\r\n"
            )

    return Response(generate(), mimetype="multipart/x-mixed-replace; boundary=frame")


@app.route("/api/config")
def api_config():
    return jsonify(
        {
            "mode": "python-ml-backend",
            "pipeline": "opencv+mediapipe",
            "controls": {
                "index_finger": "draw",
                "index_middle": "erase",
                "all_four_fingers": "clear",
                "toolbar": "color/brush/save/clear",
            },
        }
    )


@app.route("/api/save", methods=["POST"])
def api_save():
    with engine._lock:
        filename = engine.save_snapshot()
        if not filename:
            return jsonify({"ok": False, "filename": None}), 500
        engine.action_status = f"Saved {filename}"
        return jsonify({"ok": True, "filename": filename})


@app.route("/api/clear", methods=["POST"])
def api_clear():
    with engine._lock:
        engine.clear_canvas()
    return jsonify({"ok": True})


@app.route("/api/state")
def api_state():
    return jsonify(
        {
            "mode": engine.mode,
            "status": engine.action_status,
            "color": engine.selected_color_idx,
            "brush": engine.selected_brush_idx,
        }
    )


@app.route("/api/select/<int:idx>", methods=["POST"])
def api_select(idx: int):
    if idx >= len(engine.colors) + len(engine.brush_sizes):
        return jsonify({"ok": False}), 400
    with engine._lock:
        engine._handle_toolbar_selection(idx)
    return jsonify({"ok": True})


@app.route("/api/drawing.png")
def api_drawing():
    with engine._lock:
        if engine.canvas is None:
            return jsonify({"ok": False}), 404
        ok, buf = cv2.imencode(".png", engine.canvas)
    if not ok:
        return jsonify({"ok": False}), 500
    return Response(
        buf.tobytes(),
        mimetype="image/png",
        headers={"Content-Disposition": "attachment; filename=drawing.png"},
    )


@app.route("/healthz")
def healthz():
    return jsonify({"status": "ok"}), 200


@app.after_request
def add_runtime_headers(response):
    response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
    response.headers["Pragma"] = "no-cache"
    response.headers["Expires"] = "0"
    return response


@atexit.register
def _cleanup():
    engine.stop()



if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    debug = os.environ.get("FLASK_DEBUG", "0") == "1"
    app.run(host="0.0.0.0", port=port, debug=debug, threaded=True)

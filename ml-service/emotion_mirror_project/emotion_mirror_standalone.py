"""
Emotion Mirror - Standalone Desktop Prototype
=============================================
Runs a direct local OpenCV window (cv2.imshow) showing:
1. Webcam capture via cv2.VideoCapture(0)
2. Horizontal mirror flip via cv2.flip(frame, 1)
3. MediaPipe Face Mesh landmarks drawing
4. FER emotion classification with real-time HUD
5. Press 'q' or 'ESC' to exit.
"""

import cv2
import time
import os
import shutil
import mediapipe as mp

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

try:
    from fer import FER
except (ImportError, ModuleNotFoundError):
    from fer.fer import FER


def main():
    print("🚀 Initializing Emotion Mirror Standalone Prototype...")
    print("🎥 Opening webcam (device index 0)...")
    cap = cv2.VideoCapture(0)

    if not cap.isOpened():
        print("❌ Error: Could not open webcam at index 0. Check permissions or camera connection.")
        return

    # Set frame dimensions
    cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)

    # Initialize MediaPipe Face Mesh
    mp_face_mesh = mp.solutions.face_mesh
    mp_drawing = mp.solutions.drawing_utils
    mp_drawing_styles = mp.solutions.drawing_styles

    face_mesh = mp_face_mesh.FaceMesh(
        max_num_faces=1,
        refine_landmarks=True,
        min_detection_confidence=0.5,
        min_tracking_confidence=0.5
    )

    # Initialize FER emotion classifier (mtcnn=False is optimized for real-time video)
    detector = FER(mtcnn=False)

    dominant_emotion = "neutral"
    confidence = 0.0
    frame_count = 0
    emotion_interval = 3  # Run emotion detection every 3 frames for smooth 30 FPS

    print("✨ Emotion Mirror is running! Press 'q' or 'ESC' to quit.")

    while True:
        ret, frame = cap.read()
        if not ret:
            print("Failed to grab frame.")
            break

        # 1. Flip frame horizontally for mirror effect
        mirror_frame = cv2.flip(frame, 1)
        h, w, _ = mirror_frame.shape

        # 2. Convert BGR to RGB for MediaPipe processing
        rgb_frame = cv2.cvtColor(mirror_frame, cv2.COLOR_BGR2RGB)
        rgb_frame.flags.writeable = False
        results = face_mesh.process(rgb_frame)
        rgb_frame.flags.writeable = True

        # Draw MediaPipe facial landmarks
        if results.multi_face_landmarks:
            for face_landmarks in results.multi_face_landmarks:
                # Wireframe tessellation
                mp_drawing.draw_landmarks(
                    image=mirror_frame,
                    landmark_list=face_landmarks,
                    connections=mp_face_mesh.FACEMESH_TESSELLATION,
                    landmark_drawing_spec=None,
                    connection_drawing_spec=mp_drawing_styles.get_default_face_mesh_tessellation_style()
                )
                # Contours (eyes, lips, brows)
                mp_drawing.draw_landmarks(
                    image=mirror_frame,
                    landmark_list=face_landmarks,
                    connections=mp_face_mesh.FACEMESH_CONTOURS,
                    landmark_drawing_spec=None,
                    connection_drawing_spec=mp_drawing_styles.get_default_face_mesh_contours_style()
                )

        # 3. Classify Emotion with FER
        frame_count += 1
        if frame_count % emotion_interval == 0:
            emotions = detector.detect_emotions(mirror_frame)
            if emotions:
                first_face = emotions[0]
                emotions_dict = first_face.get("emotions", {})
                if emotions_dict:
                    dominant_emotion = max(emotions_dict, key=emotions_dict.get)
                    confidence = emotions_dict[dominant_emotion]

        # 4. Draw HUD Overlay
        cv2.rectangle(mirror_frame, (20, 20), (320, 85), (25, 25, 25), -1)
        cv2.rectangle(mirror_frame, (20, 20), (320, 85), (0, 255, 200), 2)
        cv2.putText(mirror_frame, "EMOTION MIRROR", (35, 45),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5, (180, 180, 180), 1, cv2.LINE_AA)
        cv2.putText(mirror_frame, f"{dominant_emotion.upper()} : {int(confidence * 100)}%", (35, 75),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 255, 200), 2, cv2.LINE_AA)

        cv2.imshow("Emotion Mirror - Standalone Prototype", mirror_frame)

        key = cv2.waitKey(1) & 0xFF
        if key == ord('q') or key == 27:
            break

    cap.release()
    cv2.destroyAllWindows()
    print("Emotion Mirror closed.")

if __name__ == "__main__":
    main()

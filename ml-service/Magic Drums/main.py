
import cv2
import mediapipe as mp
import pygame
import time
import numpy as np
import random
import os

# =====================================================
# MAGIC DRUM V2 - ASTRA CAPSTONE
# Sensory-Friendly Interactive Musical Experience
# =====================================================


# -------------------- INITIALIZATION --------------------

pygame.init()

SOUND_FOLDER = "sounds"

sound_enabled = True
volume = 0.5

sounds = {}

try:
    pygame.mixer.init()

    sound_files = {
        "crash": "crash.mp3",
        "hi_hat": "hi_hat.mp3",
        "kick-drum": "kick-drum.mp3",
        "snare-drum": "snare-drum.mp3",
        "success": "success.mp3"
    }

    for name, filename in sound_files.items():

        path = os.path.join(SOUND_FOLDER, filename)

        if os.path.exists(path):
            sounds[name] = pygame.mixer.Sound(path)
            sounds[name].set_volume(volume)

except pygame.error:
    print("Audio unavailable. Continuing without sound.")


def play_sound(name):
    if sound_enabled and name in sounds:
        sounds[name].play()


# -------------------- COLOR THEMES --------------------

themes = {

    "pastel": {
        "crash": (205, 175, 245),
        "hi_hat": (245, 190, 150),
        "kick-drum": (175, 225, 195),
        "snare-drum": (235, 205, 155),
        "background": (45, 40, 35),
        "text": (255, 255, 255)
    },

    "bright": {
        "crash": (255, 100, 200),
        "hi_hat": (255, 200, 50),
        "kick-drum": (100, 220, 100),
        "snare-drum": (100, 180, 255),
        "background": (35, 30, 25),
        "text": (255, 255, 255)
    }
}

current_theme = "pastel"


# -------------------- DRUM ZONES --------------------

drum_zones = {

    "crash": (0.70, 0.10, 0.92, 0.40),

    "hi_hat": (0.08, 0.10, 0.30, 0.40),

    "kick-drum": (0.08, 0.60, 0.30, 0.90),

    "snare-drum": (0.70, 0.60, 0.92, 0.90)

}

HIT_COOLDOWN = 0.35

last_hit_time = {
    name: 0 for name in drum_zones
}


# -------------------- GAME VARIABLES --------------------

mode = "challenge"

stars = 0
flowers = 0
rounds_completed = 0

level = 1

sequence = []
current_step = 0

wrong_attempts = 0
successful_hits = 0

message = "Welcome to Magic Drum!"
message_time = time.time()

celebration_until = 0

running = True


# -------------------- DIFFICULTY --------------------

def get_sequence_length():

    if level == 1:
        return 1

    elif level == 2:
        return 3

    return 4


def create_sequence():

    global sequence, current_step

    drum_names = list(drum_zones.keys())

    sequence = random.choices(
        drum_names,
        k=get_sequence_length()
    )

    current_step = 0


def show_message(text):

    global message, message_time

    message = text
    message_time = time.time()


create_sequence()




def complete_round():

    global stars, flowers
    global rounds_completed, level, celebration_until

    stars += 1
    flowers += 1

    rounds_completed += 1

    celebration_until = time.time() + 3

    play_sound("success")

    show_message(
        "AMAZING! YOU CREATED MAGIC MUSIC!"
    )

    # Increase difficulty gradually.
    if rounds_completed % 3 == 0 and level < 3:

        level += 1

        show_message(
            "NEW ADVENTURE UNLOCKED!"
        )

    create_sequence()




mp_hands = mp.solutions.hands

hands = mp_hands.Hands(

    static_image_mode=False,

    max_num_hands=2,

    min_detection_confidence=0.7,

    min_tracking_confidence=0.7

)

mp_drawing = mp.solutions.drawing_utils


previous_zones = {}




def get_drum_at_position(x, y):

    for name, zone in drum_zones.items():

        x1, y1, x2, y2 = zone

        if x1 < x < x2 and y1 < y < y2:
            return name

    return None


def handle_drum_hit(drum_name):

    global current_step
    global successful_hits
    global wrong_attempts

    if time.time() - last_hit_time[drum_name] < HIT_COOLDOWN:
        return

    last_hit_time[drum_name] = time.time()

    # FREE MUSIC MODE
    if mode == "free":

        play_sound(drum_name)

        show_message(
            "GREAT MUSIC! KEEP PLAYING!"
        )

        return


    expected_drum = sequence[current_step]

    if drum_name == expected_drum:

        play_sound(drum_name)

        successful_hits += 1

        current_step += 1

        show_message(
            random.choice([
                "WONDERFUL!",
                "YOU DID IT!",
                "SUPER MUSIC!",
                "AMAZING WORK!"
            ])
        )

        if current_step >= len(sequence):

            complete_round()

    else:

        wrong_attempts += 1

        # No star deduction and no sequence reset.
        # Give the child another opportunity.

        show_message(
            "THAT'S OKAY! TRY THE GLOWING DRUM!"
        )



def draw_star(frame, x, y, radius, color):

    points = []

    for i in range(10):

        angle = np.pi * i / 5 - np.pi / 2

        r = radius if i % 2 == 0 else radius * 0.45

        px = int(x + r * np.cos(angle))
        py = int(y + r * np.sin(angle))

        points.append([px, py])

    points = np.array(points, np.int32)

    cv2.fillPoly(frame, [points], color)


def draw_garden(frame):

    height, width = frame.shape[:2]

    # Garden grows with completed rounds.
    for i in range(min(flowers, 15)):

        x = 50 + (i % 8) * 48
        y = height - 65 - (i // 8) * 55

        cv2.line(
            frame,
            (x, y + 12),
            (x, y + 35),
            (100, 190, 120),
            3
        )

        cv2.circle(
            frame,
            (x, y),
            12,
            (190, 150, 245),
            -1
        )

        cv2.circle(
            frame,
            (x, y),
            5,
            (100, 220, 255),
            -1
        )


def draw_interface(frame):

    h, w = frame.shape[:2]

    colors = themes[current_theme]

    # Game title
    cv2.putText(
        frame,
        "MAGIC DRUM",
        (w // 2 - 150, 45),
        cv2.FONT_HERSHEY_DUPLEX,
        1.2,
        colors["text"],
        2
    )

    # Rewards
    cv2.putText(
        frame,
        f"Stars: {stars}",
        (25, 40),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.8,
        (0, 215, 255),
        2
    )

    cv2.putText(
        frame,
        f"Flowers: {flowers}",
        (25, 75),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.65,
        colors["text"],
        2
    )

    cv2.putText(
        frame,
        f"Level: {level}",
        (w - 160, 40),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.7,
        colors["text"],
        2
    )


    cv2.putText(
        frame,
        f"Mode: {mode.upper()}",
        (w - 220, 75),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.55,
        colors["text"],
        2
    )

    for name, zone in drum_zones.items():

        x1, y1, x2, y2 = zone

        p1 = (int(x1 * w), int(y1 * h))
        p2 = (int(x2 * w), int(y2 * h))

        color = colors[name]

        is_target = (
            mode == "challenge"
            and name == sequence[current_step]
        )

        thickness = 5 if is_target else 2

        if is_target:

            # Soft target highlight
            overlay = frame.copy()

            cv2.rectangle(
                overlay,
                p1,
                p2,
                color,
                -1
            )

            frame[:] = cv2.addWeighted(
                overlay,
                0.18,
                frame,
                0.82,
                0
            )

        cv2.rectangle(
            frame,
            p1,
            p2,
            color,
            thickness
        )

        cv2.putText(
            frame,
            name.upper(),
            (p1[0] + 8, p1[1] + 30),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.65,
            colors["text"],
            2
        )

        if is_target:

            cv2.putText(
                frame,
                "PLAY ME!",
                (p1[0] + 8, p2[1] - 12),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.65,
                colors["text"],
                2
            )

    # Challenge progress
    if mode == "challenge":

        progress = (
            f"Progress: {current_step}/{len(sequence)}"
        )

        cv2.putText(
            frame,
            progress,
            (w // 2 - 100, h - 25),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.7,
            colors["text"],
            2
        )

    # Friendly feedback
    if time.time() - message_time < 2.5:

        cv2.putText(
            frame,
            message,
            (w // 2 - 210, 110),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.7,
            (255, 255, 255),
            2
        )

    # Reward celebration
    if time.time() < celebration_until:

        for _ in range(12):

            x = random.randint(20, w - 20)
            y = random.randint(100, h - 100)

            draw_star(
                frame,
                x,
                y,
                random.randint(8, 16),
                (0, 220, 255)
            )

    draw_garden(frame)




cap = cv2.VideoCapture(0)

if not cap.isOpened():

    print("Camera not found. Check camera permissions.")

    hands.close()
    pygame.quit()

    raise SystemExit

cap.set(cv2.CAP_PROP_FRAME_WIDTH, 1280)
cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 720)



while running:

    success, frame = cap.read()

    if not success:
        show_message("Camera frame unavailable")
        continue

    frame = cv2.flip(frame, 1)

    h, w, _ = frame.shape

    rgb_frame = cv2.cvtColor(
        frame,
        cv2.COLOR_BGR2RGB
    )

    results = hands.process(rgb_frame)

    current_fingers = set()

    if results.multi_hand_landmarks:

        for hand_index, hand_landmarks in enumerate(
            results.multi_hand_landmarks
        ):

            mp_drawing.draw_landmarks(
                frame,
                hand_landmarks,
                mp_hands.HAND_CONNECTIONS
            )


            fingertips = [
                mp_hands.HandLandmark.INDEX_FINGER_TIP,
                mp_hands.HandLandmark.MIDDLE_FINGER_TIP
            ]

            for finger_index in fingertips:

                landmark = hand_landmarks.landmark[
                    finger_index
                ]

                finger_id = (
                    hand_index,
                    int(finger_index)
                )

                current_fingers.add(finger_id)

                drum_name = get_drum_at_position(
                    landmark.x,
                    landmark.y
                )

                old_zone = previous_zones.get(
                    finger_id
                )

                if drum_name is not None and drum_name != old_zone:

                    handle_drum_hit(drum_name)

                previous_zones[finger_id] = drum_name

                # Draw fingertip position.
                px = int(landmark.x * w)
                py = int(landmark.y * h)

                cv2.circle(
                    frame,
                    (px, py),
                    10,
                    (255, 255, 255),
                    -1
                )

    # Clear old finger states when hands disappear.
    for finger_id in list(previous_zones.keys()):

        if finger_id not in current_fingers:

            previous_zones[finger_id] = None

    # Draw game interface.
    draw_interface(frame)

    cv2.imshow(
        "ASTRA - Magic Drum V2",
        frame
    )

    key = cv2.waitKey(1) & 0xFF

    # EXIT
    if key == ord("q"):
        running = False

    # CHALLENGE MODE
    elif key == ord("1"):

        mode = "challenge"

        create_sequence()

        show_message("LET'S PLAY MAGIC DRUM!")

    # FREE MUSIC MODE
    elif key == ord("2"):

        mode = "free"

        show_message("CREATE YOUR OWN MUSIC!")

    # CHANGE THEME
    elif key == ord("t"):

        current_theme = (
            "bright" if current_theme == "pastel"
            else "pastel"
        )

        show_message("NEW COLOR THEME!")

    # SOUND ON/OFF
    elif key == ord("m"):

        sound_enabled = not sound_enabled

        show_message(
            "SOUND ON" if sound_enabled else "SOUND OFF"
        )

    # VOLUME UP
    elif key == ord("+") or key == ord("="):

        volume = min(1.0, volume + 0.1)

        for sound in sounds.values():
            sound.set_volume(volume)

    # VOLUME DOWN
    elif key == ord("-"):

        volume = max(0.0, volume - 0.1)

        for sound in sounds.values():
            sound.set_volume(volume)

    # RESET GAME
    elif key == ord("r"):

        stars = 0
        flowers = 0
        rounds_completed = 0
        level = 1

        wrong_attempts = 0
        successful_hits = 0

        create_sequence()

        show_message("NEW GAME STARTED!")


# -------------------- CLEANUP --------------------

cap.release()

hands.close()

cv2.destroyAllWindows()

pygame.quit()

print("\nMAGIC DRUM SESSION SUMMARY")

print("Stars earned:", stars)
print("Flowers grown:", flowers)
print("Rounds completed:", rounds_completed)
print("Successful hits:", successful_hits)
print("Wrong attempts:", wrong_attempts)

print("\nThank you for playing Magic Drum!")

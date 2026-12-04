import { useCallback, useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { Camera, CameraOff, RotateCcw, Volume2 } from 'lucide-react';
import { apiRequest } from '../utils/api';
import { PlayShell, Stat, Celebration, SaveBar } from '../components/Playful';

// Ids and zones mirror DRUM_ZONES in ml-service/main.py.
const DRUM_PADS = [
  { id: 'hi_hat', label: 'Hi-Hat', emoji: '🔔', color: '#FFB07C', file: 'hi_hat', zone: { left: '8%', top: '10%' } },
  { id: 'crash', label: 'Crash', emoji: '✨', color: '#D3AFFF', file: 'crash', zone: { left: '70%', top: '10%' } },
  { id: 'kick', label: 'Big Drum', emoji: '🥁', color: '#9BE3B0', file: 'kick-drum', zone: { left: '8%', top: '60%' } },
  { id: 'snare', label: 'Snare', emoji: '🪘', color: '#FFE08A', file: 'snare-drum', zone: { left: '70%', top: '60%' } },
];

const MAX_LEVEL = 3;
const SEQUENCE_LENGTH = { 1: 1, 2: 3, 3: 4 };
const PRAISE = ['Wonderful!', 'You did it!', 'Super music!', 'Amazing work!'];

const createSequence = (level) =>
  Array.from({ length: SEQUENCE_LENGTH[level] }, () => DRUM_PADS[Math.floor(Math.random() * DRUM_PADS.length)].id);

const newGame = () => ({ sequence: createSequence(1), step: 0, level: 1, stars: 0 });

const ML_WS_BASE = (import.meta.env.VITE_ML_WS_URL || 'ws://localhost:8000').replace(/\/$/, '');

export default function MagicDrumPage() {
  const token = useSelector((state) => state.auth.token);
  const childMode = useSelector((state) => state.ui.childMode);

  const soundsRef = useRef({});
  const volumeRef = useRef(0.5);
  const gameRef = useRef(null);
  const celebrateTimerRef = useRef(null);
  const videoRef = useRef(null);
  const offscreenCanvasRef = useRef(null);
  const streamRef = useRef(null);
  const lastTapRef = useRef(null);
  const lastZoneHitRef = useRef({ drum: null, time: 0 });

  const [volume, setVolume] = useState(0.5);
  const [beatsHit, setBeatsHit] = useState(0);
  const [activePad, setActivePad] = useState(null);
  const [latencies, setLatencies] = useState([]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [airDrumming, setAirDrumming] = useState(false);
  const [webcamError, setWebcamError] = useState('');
  const [mlSource, setMlSource] = useState(null);
  const [saveMessage, setSaveMessage] = useState('');
  const [mode, setMode] = useState('challenge');
  const [game, setGame] = useState(newGame);
  const [message, setMessage] = useState('Tap the glowing drum!');
  const [celebrating, setCelebrating] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setAirDrumming(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
      clearTimeout(celebrateTimerRef.current);
    };
  }, []);

  // The camera loop reads the latest game from a ref, so a hit never restarts the stream.
  gameRef.current = { ...game, mode };

  const playSound = useCallback((name) => {
    if (!soundsRef.current[name]) soundsRef.current[name] = new Audio(`/sounds/${name}.mp3`);
    const audio = soundsRef.current[name];
    audio.volume = volumeRef.current;
    audio.currentTime = 0;
    audio.play().catch(() => {}); // browsers block audio until the first tap
  }, []);

  const advanceGame = useCallback((padId) => {
    const current = gameRef.current;
    if (current.mode === 'free') {
      setMessage('Great music! Keep playing!');
      return;
    }
    // A wrong drum never takes anything away; the child just tries again.
    if (padId !== current.sequence[current.step]) {
      setMessage("That's okay! Try the glowing drum.");
      return;
    }

    let next = { ...current, step: current.step + 1 };
    let text = PRAISE[Math.floor(Math.random() * PRAISE.length)];
    if (next.step >= next.sequence.length) {
      const stars = current.stars + 1;
      const level = stars % 3 === 0 ? Math.min(MAX_LEVEL, current.level + 1) : current.level;
      text = level > current.level ? 'New adventure unlocked!' : 'Amazing! You made magic music!';
      next = { ...current, sequence: createSequence(level), step: 0, level, stars };
      playSound('success');
      setCelebrating(true);
      clearTimeout(celebrateTimerRef.current);
      celebrateTimerRef.current = setTimeout(() => setCelebrating(false), 2200);
    }
    gameRef.current = next;
    setGame({ sequence: next.sequence, step: next.step, level: next.level, stars: next.stars });
    setMessage(text);
  }, [playSound]);

  const triggerPad = useCallback((pad) => {
    playSound(pad.file);

    const tapTime = Date.now();
    if (lastTapRef.current) {
      const delta = tapTime - lastTapRef.current;
      if (delta < 3000) {
        setLatencies((prev) => [...prev.slice(-19), delta]);
      }
    }
    lastTapRef.current = tapTime;

    setBeatsHit((b) => b + 1);
    setActivePad(pad.id);
    setTimeout(() => setActivePad(null), 180);
    advanceGame(pad.id);
  }, [playSound, advanceGame]);

  const handleDrumHitResult = useCallback((res) => {
    if (res.hitDrum) {
      const now = Date.now();
      const last = lastZoneHitRef.current;
      if (last.drum !== res.hitDrum || now - last.time > 400) {
        const matchedPad = DRUM_PADS.find((p) => p.id === res.hitDrum);
        if (matchedPad) {
          triggerPad(matchedPad);
          lastZoneHitRef.current = { drum: res.hitDrum, time: now };
        }
      }
    } else {
      lastZoneHitRef.current = { drum: null, time: 0 };
    }
  }, [triggerPad]);

  const toggleAirDrumming = async () => {
    if (airDrumming) {
      stopCamera();
      return;
    }
    setWebcamError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
      });
      streamRef.current = stream;
      setAirDrumming(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 50);
    } catch {
      setWebcamError('Camera access was not granted. You can still tap the drum pads directly.');
      setAirDrumming(false);
    }
  };

  useEffect(() => {
    if (!airDrumming) return undefined;

    let cancelled = false;
    let ws = null;
    let fallbackTimer = null;

    const getOffscreenCanvas = () => {
      if (!offscreenCanvasRef.current) {
        offscreenCanvasRef.current = document.createElement('canvas');
      }
      const c = offscreenCanvasRef.current;
      c.width = 256;
      c.height = 192;
      return c;
    };

    const sendNextWsFrame = () => {
      if (cancelled || !ws || ws.readyState !== WebSocket.OPEN) return;
      const video = videoRef.current;
      if (!video || video.readyState < 2 || !video.videoWidth) {
        requestAnimationFrame(sendNextWsFrame);
        return;
      }
      const offscreen = getOffscreenCanvas();
      offscreen.getContext('2d').drawImage(video, 0, 0, offscreen.width, offscreen.height);
      offscreen.toBlob(
        (blob) => {
          if (!cancelled && blob && ws && ws.readyState === WebSocket.OPEN) {
            ws.send(blob);
          }
        },
        'image/jpeg',
        0.5
      );
    };

    const startHttpFallback = () => {
      const tick = async () => {
        if (cancelled) return;
        const video = videoRef.current;
        if (video && video.readyState >= 2 && video.videoWidth) {
          const offscreen = getOffscreenCanvas();
          offscreen.getContext('2d').drawImage(video, 0, 0, offscreen.width, offscreen.height);
          const image_base64 = offscreen.toDataURL('image/jpeg', 0.5);
          try {
            const res = await apiRequest('/ml/magic-drum', {
              method: 'POST',
              body: JSON.stringify({ image_base64 }),
            });
            if (!cancelled) {
              setMlSource(res.source);
              handleDrumHitResult(res);
            }
          } catch {
            // Keep running on transient errors
          }
        }
        if (!cancelled) {
          fallbackTimer = setTimeout(tick, 100);
        }
      };
      tick();
    };

    try {
      ws = new WebSocket(`${ML_WS_BASE}/ws/magic-drum`);
      ws.onopen = () => {
        if (!cancelled) {
          setMlSource('python-ml');
          sendNextWsFrame();
        }
      };
      ws.onmessage = (event) => {
        if (cancelled) return;
        try {
          handleDrumHitResult(JSON.parse(event.data));
        } catch {
          // Ignore malformed frame JSON
        }
        requestAnimationFrame(sendNextWsFrame);
      };
      ws.onerror = () => {
        if (!cancelled) {
          ws.close();
          startHttpFallback();
        }
      };
    } catch {
      startHttpFallback();
    }

    return () => {
      cancelled = true;
      if (fallbackTimer) clearTimeout(fallbackTimer);
      if (ws && ws.readyState < WebSocket.CLOSING) {
        ws.close();
      }
    };
  }, [airDrumming, handleDrumHitResult]);

  const avgLatency =
    latencies.length > 0
      ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
      : 320;

  const handleSaveSession = async () => {
    setSaveMessage('');
    try {
      const telemetry = await apiRequest('/ml/magic-drum', {
        method: 'POST',
        body: JSON.stringify({
          beatsHit,
          responseLatency: avgLatency,
        }),
      });
      setMlSource(telemetry.source);

      if (!token) {
        setSaveMessage(`Engagement score: ${telemetry.engagementScore}%. Sign in to save to your dashboard.`);
        return;
      }

      await apiRequest('/sessions', {
        method: 'POST',
        body: JSON.stringify({
          module: 'magic-drum',
          status: 'completed',
          durationSeconds: Math.max(elapsedSeconds, 15),
          accuracyScore: telemetry.engagementScore,
          metrics: {
            stars: game.stars,
            beatsHit,
            responseLatencyMs: avgLatency,
            engagementScore: telemetry.engagementScore,
          },
        }),
      });
      setSaveMessage(`Session saved (Engagement score: ${telemetry.engagementScore}%).`);
    } catch (err) {
      setSaveMessage(err.message);
    }
  };

  const target = mode === 'challenge' ? game.sequence[game.step] : null;

  const chooseMode = (next) => {
    setMode(next);
    setGame((g) => ({ ...g, sequence: createSequence(g.level), step: 0 }));
    setMessage(next === 'free' ? 'Create your own music!' : 'Tap the glowing drum!');
  };

  const resetGame = () => {
    setGame(newGame());
    setBeatsHit(0);
    setLatencies([]);
    setMessage('New game!');
  };

  return (
    <PlayShell
      tone="drum"
      emoji="🥁"
      title="Magic Drum"
      subtitle="Play the drums, earn stars and grow your garden!"
      engine={!childMode && mlSource && (mlSource === 'python-ml' ? 'Engine: Python ML (MediaPipe)' : 'Engine: offline')}
    >
      <Celebration show={celebrating} />

      <div className="flex flex-wrap justify-center items-center gap-3">
        <button type="button" aria-pressed={mode === 'challenge'} onClick={() => chooseMode('challenge')} className="play-btn">
          🎯 Follow Me
        </button>
        <button type="button" aria-pressed={mode === 'free'} onClick={() => chooseMode('free')} className="play-btn">
          🎶 Free Play
        </button>
        <button type="button" aria-pressed={airDrumming} onClick={toggleAirDrumming} className="play-btn">
          {airDrumming ? <CameraOff className="w-5 h-5" /> : <Camera className="w-5 h-5" />}
          {airDrumming ? 'Stop Air Drums' : 'Air Drums'}
        </button>
        <button type="button" onClick={resetGame} className="play-btn">
          <RotateCcw className="w-5 h-5" /> New Game
        </button>
        <label className="play-btn">
          <Volume2 className="w-5 h-5" />
          <input
            type="range"
            aria-label="Volume"
            min="0"
            max="1"
            step="0.1"
            value={volume}
            onChange={(e) => {
              setVolume(Number(e.target.value));
              volumeRef.current = Number(e.target.value);
            }}
            className="w-28 cursor-pointer"
          />
        </label>
      </div>

      <div className="play-card text-center space-y-2">
        <p className="text-2xl font-bold" role="status">{message}</p>
        {mode === 'challenge' && (
          <div className="flex justify-center gap-3" aria-label="Drums to play, in order">
            {game.sequence.map((id, i) => (
              <span key={i} className="text-4xl" style={{ opacity: i === game.step ? 1 : 0.35 }}>
                {i < game.step ? '✅' : DRUM_PADS.find((p) => p.id === id).emoji}
              </span>
            ))}
          </div>
        )}
      </div>

      {webcamError && <p className="play-card text-center">{webcamError}</p>}

      {airDrumming && (
        <div className="play-card max-w-xl mx-auto space-y-2">
          <div className="play-stage aspect-[4/3]">
            <video ref={videoRef} autoPlay playsInline muted />
            {DRUM_PADS.map((pad) => (
              <div
                key={pad.id}
                className="play-zone"
                style={{
                  ...pad.zone,
                  width: '22%',
                  height: '30%',
                  backgroundColor: pad.color,
                  borderColor: target === pad.id ? '#FFB800' : '#FFFFFF',
                  borderWidth: target === pad.id ? 8 : 4,
                  opacity: activePad === pad.id || target === pad.id ? 0.95 : 0.6,
                }}
              >
                {pad.emoji}
              </div>
            ))}
          </div>
          <p className="text-center font-medium">
            {mlSource === 'fallback'
              ? 'The hand helper is resting. Ask a grown-up to start it.'
              : '☝️ Point your finger into a coloured box to play it!'}
          </p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-6 max-w-xl mx-auto">
        {DRUM_PADS.map((pad) => (
          <button
            key={pad.id}
            type="button"
            onClick={() => triggerPad(pad)}
            className={`play-btn play-tile play-pad ${activePad === pad.id ? 'play-pad-hit' : ''} ${target === pad.id ? 'play-pad-target' : ''}`}
            style={{ backgroundColor: pad.color }}
          >
            <span className="play-emoji" aria-hidden="true">{pad.emoji}</span>
            <span>{pad.label}</span>
          </button>
        ))}
      </div>

      <div className="play-card text-center">
        <h2 className="text-xl">My Magic Garden</h2>
        <p className="text-4xl" aria-label={`${game.stars} flowers`}>
          {game.stars === 0
            ? '🌱'
            : Array.from({ length: Math.min(game.stars, 15) }, (_, i) => ['🌸', '🌻', '🌷', '🌼', '🌺'][i % 5]).join(' ')}
        </p>
      </div>

      <SaveBar onSave={handleSaveSession} message={saveMessage}>
        <Stat emoji="⭐" label="Stars" value={game.stars} />
        <Stat emoji="🚀" label="Level" value={game.level} />
        <Stat emoji="🥁" label="Beats" value={beatsHit} />
        <Stat emoji="⏰" label="Time" value={`${elapsedSeconds}s`} />
        {!childMode && <Stat emoji="⚡" label="Avg interval" value={`${avgLatency} ms`} />}
      </SaveBar>
    </PlayShell>
  );
}

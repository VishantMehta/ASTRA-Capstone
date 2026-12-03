import { useCallback, useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { Camera, CameraOff, Volume2, Save } from 'lucide-react';
import { apiRequest } from '../utils/api';

const DRUM_PADS = [
  { id: 'kick', label: 'Warm Bass', freq: 110, type: 'sine', decay: 0.45 },
  { id: 'snare', label: 'Soft Snare', freq: 175, type: 'triangle', decay: 0.35 },
  { id: 'hi_hat', label: 'Hi-Hat Tap', freq: 330, type: 'sine', decay: 0.2 },
  { id: 'crash', label: 'Calm Chime', freq: 440, type: 'sine', decay: 0.55 },
];

const ML_WS_BASE = (typeof __ML_WS_URL__ !== 'undefined' ? __ML_WS_URL__ : 'ws://localhost:8000').replace(/\/$/, '');

export default function MagicDrumPage() {
  const token = useSelector((state) => state.auth.token);
  const childMode = useSelector((state) => state.ui.childMode);

  const audioCtxRef = useRef(null);
  const videoRef = useRef(null);
  const offscreenCanvasRef = useRef(null);
  const streamRef = useRef(null);
  const lastTapRef = useRef(null);
  const lastZoneHitRef = useRef({ drum: null, time: 0 });

  const [volumeLimit, setVolumeLimit] = useState(0.45);
  const [beatsHit, setBeatsHit] = useState(0);
  const [activePad, setActivePad] = useState(null);
  const [latencies, setLatencies] = useState([]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [airDrumming, setAirDrumming] = useState(false);
  const [webcamError, setWebcamError] = useState('');
  const [mlSource, setMlSource] = useState(null);
  const [saveMessage, setSaveMessage] = useState('');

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
    return () => stopCamera();
  }, []);

  const getAudioContext = () => {
    if (!audioCtxRef.current) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      audioCtxRef.current = new AudioCtx();
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume();
    }
    return audioCtxRef.current;
  };

  const triggerPad = useCallback((pad) => {
    const ctx = getAudioContext();
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = pad.type;
    osc.frequency.setValueAtTime(pad.freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, pad.freq * 0.65), now + pad.decay);

    const safePeak = Math.min(0.55, Math.max(0.05, volumeLimit));
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(safePeak, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + pad.decay);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + pad.decay + 0.02);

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
  }, [volumeLimit]);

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

  return (
    <main className={`${childMode ? 'max-w-xl' : 'max-w-4xl'} mx-auto px-4 sm:px-6 py-10 space-y-6`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-semibold">Magic Drum</h1>
          <p className="text-sm" style={{ color: 'var(--text-body)' }}>
            Tap the pads or enable Air Drumming to explore gentle, volume-limited tones.
          </p>
        </div>

        {mlSource && !childMode && (
          <span
            className="text-xs font-medium px-2.5 py-1 rounded-md border"
            style={{
              backgroundColor: 'var(--surface-card)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-body)',
            }}
          >
            Engine: {mlSource === 'python-ml' ? 'Python ML (MediaPipe)' : 'Fallback'}
          </span>
        )}
      </div>

      {/* Volume Limiter & Air Drumming Toggle */}
      <div
        className="rounded-xl border p-4 flex flex-wrap items-center justify-between gap-4"
        style={{ backgroundColor: 'var(--surface-card)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex flex-wrap items-center gap-3">
          <Volume2 className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
          <label htmlFor="volume-limiter" className="text-sm font-medium">
            Volume Limiter ({Math.round((volumeLimit / 0.55) * 100)}%)
          </label>
          <input
            id="volume-limiter"
            type="range"
            min="0.08"
            max="0.55"
            step="0.05"
            value={volumeLimit}
            onChange={(e) => setVolumeLimit(Number(e.target.value))}
            className="w-36 cursor-pointer"
          />
        </div>

        <button
          type="button"
          onClick={toggleAirDrumming}
          className="px-4 py-2 rounded-lg border text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
          style={{
            backgroundColor: airDrumming ? 'var(--accent-primary)' : 'var(--bg-primary)',
            color: airDrumming ? '#FFFFFF' : 'var(--text-heading)',
            borderColor: airDrumming ? 'var(--accent-primary)' : 'var(--border-subtle)',
          }}
        >
          {airDrumming ? <CameraOff className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
          <span>{airDrumming ? 'Stop Air Drumming' : 'Air Drumming (Camera ML)'}</span>
        </button>
      </div>

      {webcamError && (
        <p className="text-xs" style={{ color: 'var(--accent-secondary)' }}>
          {webcamError}
        </p>
      )}

      {airDrumming && (
        <div
          className="rounded-xl border p-4 flex flex-col sm:flex-row items-center gap-4"
          style={{ backgroundColor: 'var(--surface-card)', borderColor: 'var(--border-subtle)' }}
        >
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-56 aspect-video rounded-lg object-cover border shrink-0"
            style={{ borderColor: 'var(--border-subtle)', transform: 'scaleX(-1)' }}
          />
          <p className="text-sm" style={{ color: 'var(--text-body)' }}>
            Move your index finger into the four corners of the camera frame (top-left: Hi-Hat, top-right: Calm Chime, bottom-left: Warm Bass, bottom-right: Soft Snare).
          </p>
        </div>
      )}

      {/* Drum Pads Grid */}
      <div className={`grid ${childMode ? 'grid-cols-1 gap-4' : 'grid-cols-2 gap-5'}`}>
        {DRUM_PADS.map((pad) => {
          const isActive = activePad === pad.id;
          return (
            <button
              key={pad.id}
              type="button"
              onClick={() => triggerPad(pad)}
              className="rounded-xl border p-8 text-center font-semibold text-lg cursor-pointer"
              style={{
                backgroundColor: isActive ? 'var(--accent-sage)' : 'var(--surface-card)',
                borderColor: isActive ? 'var(--accent-primary)' : 'var(--border-subtle)',
                color: 'var(--text-heading)',
                minHeight: '120px',
              }}
            >
              {pad.label}
            </button>
          );
        })}
      </div>

      {/* Session Telemetry & Save */}
      <div
        className="rounded-xl border p-4 flex flex-wrap items-center justify-between gap-4"
        style={{ backgroundColor: 'var(--surface-card)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex flex-wrap items-center gap-6 text-sm">
          <span>
            Beats Hit: <strong>{beatsHit}</strong>
          </span>
          <span>
            Avg Interval: <strong>{avgLatency} ms</strong>
          </span>
          <span>
            Time: <strong>{elapsedSeconds}s</strong>
          </span>
        </div>

        <button
          type="button"
          onClick={handleSaveSession}
          className="px-5 py-2.5 rounded-lg text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
          style={{ backgroundColor: 'var(--accent-primary)' }}
        >
          <Save className="w-4 h-4" />
          <span>Finish &amp; Save Session</span>
        </button>
      </div>

      {saveMessage && (
        <p className="text-sm text-center" style={{ color: 'var(--text-body)' }}>
          {saveMessage}
        </p>
      )}
    </main>
  );
}

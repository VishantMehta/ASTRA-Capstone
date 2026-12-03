import { useCallback, useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { Camera, Hand, RotateCcw, Save } from 'lucide-react';
import { apiRequest } from '../utils/api';

const PALETTE = [
  { label: 'Teal', value: '#1F6E66' },
  { label: 'Slate Blue', value: '#4A6B82' },
  { label: 'Terracotta', value: '#C86D51' },
  { label: 'Charcoal', value: '#2C3539' },
];

const SHAPES = ['Circle', 'Square', 'Triangle'];
const ML_WS_BASE = (typeof __ML_WS_URL__ !== 'undefined' ? __ML_WS_URL__ : 'ws://localhost:8000').replace(/\/$/, '');

export default function MagicCanvasPage() {
  const token = useSelector((state) => state.auth.token);
  const childMode = useSelector((state) => state.ui.childMode);

  const canvasRef = useRef(null);
  const videoRef = useRef(null);
  const offscreenCanvasRef = useRef(null);
  const streamRef = useRef(null);
  const drawingRef = useRef(false);
  const airDrawingActiveStrokeRef = useRef(false);
  const airPrevPointRef = useRef(null);
  const strokeColorRef = useRef('#1F6E66');

  const [inputMode, setInputMode] = useState('pointer'); // 'pointer' | 'camera'
  const [drawMode, setDrawMode] = useState('free'); // 'free' | 'trace'
  const [traceShape, setTraceShape] = useState('Circle');
  const [strokeColor, setStrokeColor] = useState('#1F6E66');
  const [strokesCompleted, setStrokesCompleted] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [webcamError, setWebcamError] = useState('');
  const [airStatus, setAirStatus] = useState(null);
  const [mlSource, setMlSource] = useState(null);
  const [saveMessage, setSaveMessage] = useState('');

  useEffect(() => {
    strokeColorRef.current = strokeColor;
  }, [strokeColor]);

  useEffect(() => {
    const timer = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    airDrawingActiveStrokeRef.current = false;
    airPrevPointRef.current = null;
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const applyCanvasResult = useCallback((res) => {
    setAirStatus(res);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    if (res.gesture === 'clear') {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      airDrawingActiveStrokeRef.current = false;
      airPrevPointRef.current = null;
      setStrokesCompleted(0);
      return;
    }

    if (res.handDetected && (res.isDrawing || res.gesture === 'erase')) {
      const x = res.cursorX * canvas.width;
      const y = res.cursorY * canvas.height;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (res.gesture === 'erase') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.lineWidth = 22;
      } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = strokeColorRef.current;
        ctx.lineWidth = 6;
      }

      if (!airDrawingActiveStrokeRef.current || !airPrevPointRef.current) {
        airDrawingActiveStrokeRef.current = true;
        airPrevPointRef.current = { x, y };
      } else {
        ctx.beginPath();
        ctx.moveTo(airPrevPointRef.current.x, airPrevPointRef.current.y);
        ctx.lineTo(x, y);
        ctx.stroke();
        airPrevPointRef.current = { x, y };
      }
      ctx.globalCompositeOperation = 'source-over';
    } else {
      if (airDrawingActiveStrokeRef.current) {
        setStrokesCompleted((s) => s + 1);
      }
      airDrawingActiveStrokeRef.current = false;
      airPrevPointRef.current = null;
    }
  }, []);

  const switchToAirDrawing = async () => {
    setWebcamError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
      });
      streamRef.current = stream;
      setInputMode('camera');
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 50);
    } catch {
      setWebcamError('Camera access was not granted. Switched back to Mouse / Touch.');
      setInputMode('pointer');
    }
  };

  const handleSelectInputMode = (nextMode) => {
    if (nextMode === 'camera') {
      switchToAirDrawing();
    } else {
      stopCamera();
      setInputMode('pointer');
      setAirStatus(null);
    }
  };

  useEffect(() => {
    if (inputMode !== 'camera') return undefined;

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
            const res = await apiRequest('/ml/magic-canvas', {
              method: 'POST',
              body: JSON.stringify({ image_base64 }),
            });
            if (!cancelled) {
              setMlSource(res.source);
              applyCanvasResult(res);
            }
          } catch {
            // Keep running on transient errors
          }
        }
        if (!cancelled) {
          fallbackTimer = setTimeout(tick, 90);
        }
      };
      tick();
    };

    try {
      ws = new WebSocket(`${ML_WS_BASE}/ws/magic-canvas`);
      ws.onopen = () => {
        if (!cancelled) {
          setMlSource('python-ml');
          sendNextWsFrame();
        }
      };
      ws.onmessage = (event) => {
        if (cancelled) return;
        try {
          const res = JSON.parse(event.data);
          applyCanvasResult(res);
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
  }, [inputMode, applyCanvasResult]);

  const getCoords = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  };

  const handlePointerDown = (e) => {
    if (inputMode !== 'pointer') return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const { x, y } = getCoords(e);
    drawingRef.current = true;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const handlePointerMove = (e) => {
    if (inputMode !== 'pointer' || !drawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const { x, y } = getCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    setStrokesCompleted((s) => s + 1);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setStrokesCompleted(0);
  };

  const handleSaveSession = async () => {
    setSaveMessage('');
    try {
      const telemetry = await apiRequest('/ml/magic-canvas', {
        method: 'POST',
        body: JSON.stringify({
          strokesCompleted,
          sessionDuration: elapsedSeconds,
        }),
      });
      setMlSource(telemetry.source);

      if (!token) {
        setSaveMessage(`Focus score: ${telemetry.focusScore}%. Sign in to save to your dashboard.`);
        return;
      }

      await apiRequest('/sessions', {
        method: 'POST',
        body: JSON.stringify({
          module: 'magic-canvas',
          status: 'completed',
          durationSeconds: Math.max(elapsedSeconds, 15),
          accuracyScore: telemetry.focusScore,
          metrics: {
            strokesCompleted,
            focusScore: telemetry.focusScore,
          },
        }),
      });
      setSaveMessage(`Session saved (Focus score: ${telemetry.focusScore}%).`);
    } catch (err) {
      setSaveMessage(err.message);
    }
  };

  return (
    <main className={`${childMode ? 'max-w-xl' : 'max-w-5xl'} mx-auto px-4 sm:px-6 py-10 space-y-6`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-semibold">Magic Canvas</h1>
          <p className="text-sm" style={{ color: 'var(--text-body)' }}>
            Draw with your pointer, touch, or air-drawing hand gestures at your own pace.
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

      {/* Controls Bar */}
      <div
        className="rounded-xl border p-4 flex flex-wrap items-center justify-between gap-4"
        style={{ backgroundColor: 'var(--surface-card)', borderColor: 'var(--border-subtle)' }}
      >
        {/* Input Method Toggle */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleSelectInputMode('pointer')}
            className="px-4 py-2 rounded-lg border text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
            style={{
              backgroundColor: inputMode === 'pointer' ? 'var(--accent-primary)' : 'var(--bg-primary)',
              color: inputMode === 'pointer' ? '#FFFFFF' : 'var(--text-heading)',
              borderColor: inputMode === 'pointer' ? 'var(--accent-primary)' : 'var(--border-subtle)',
            }}
          >
            <Hand className="w-4 h-4" />
            <span>Mouse / Touch</span>
          </button>
          <button
            type="button"
            onClick={() => handleSelectInputMode('camera')}
            className="px-4 py-2 rounded-lg border text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
            style={{
              backgroundColor: inputMode === 'camera' ? 'var(--accent-primary)' : 'var(--bg-primary)',
              color: inputMode === 'camera' ? '#FFFFFF' : 'var(--text-heading)',
              borderColor: inputMode === 'camera' ? 'var(--accent-primary)' : 'var(--border-subtle)',
            }}
          >
            <Camera className="w-4 h-4" />
            <span>Air Drawing (Camera ML)</span>
          </button>
        </div>

        {/* Free Draw vs Trace */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDrawMode('free')}
            className="px-3.5 py-2 rounded-lg border text-sm font-medium cursor-pointer"
            style={{
              backgroundColor: drawMode === 'free' ? 'var(--accent-sage)' : 'var(--bg-primary)',
              color: drawMode === 'free' ? 'var(--accent-primary)' : 'var(--text-heading)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            Free Draw
          </button>
          <button
            type="button"
            onClick={() => setDrawMode('trace')}
            className="px-3.5 py-2 rounded-lg border text-sm font-medium cursor-pointer"
            style={{
              backgroundColor: drawMode === 'trace' ? 'var(--accent-sage)' : 'var(--bg-primary)',
              color: drawMode === 'trace' ? 'var(--accent-primary)' : 'var(--text-heading)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            Trace Shape
          </button>

          {drawMode === 'trace' && (
            <select
              value={traceShape}
              onChange={(e) => setTraceShape(e.target.value)}
              className="px-3 py-2 rounded-lg border text-sm"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-primary)' }}
            >
              {SHAPES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {PALETTE.map((c) => (
            <button
              key={c.value}
              type="button"
              aria-label={`Color ${c.label}`}
              onClick={() => setStrokeColor(c.value)}
              className="w-8 h-8 rounded-full border-2 cursor-pointer"
              style={{
                backgroundColor: c.value,
                borderColor: strokeColor === c.value ? 'var(--text-heading)' : 'transparent',
                minHeight: '32px',
              }}
            />
          ))}

          <button
            type="button"
            onClick={clearCanvas}
            className="px-3 py-2 rounded-lg border text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
            style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-primary)' }}
          >
            <RotateCcw className="w-4 h-4" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* Canvas & Optional Air Drawing Webcam Preview */}
      <div className={`grid grid-cols-1 ${inputMode === 'camera' && !childMode ? 'lg:grid-cols-12' : ''} gap-5`}>
        <div
          className={`${inputMode === 'camera' && !childMode ? 'lg:col-span-8' : ''} rounded-xl border p-4 relative`}
          style={{ backgroundColor: 'var(--bg-primary)', borderColor: 'var(--border-subtle)' }}
        >
          {drawMode === 'trace' && (
            <svg
              viewBox="0 0 800 450"
              className="w-full h-full absolute inset-0 pointer-events-none p-4"
            >
              {traceShape === 'Circle' && (
                <circle
                  cx="400"
                  cy="225"
                  r="140"
                  fill="none"
                  stroke="#9CA3AF"
                  strokeWidth="4"
                  strokeDasharray="10 10"
                />
              )}
              {traceShape === 'Square' && (
                <rect
                  x="260"
                  y="85"
                  width="280"
                  height="280"
                  fill="none"
                  stroke="#9CA3AF"
                  strokeWidth="4"
                  strokeDasharray="10 10"
                />
              )}
              {traceShape === 'Triangle' && (
                <polygon
                  points="400,75 240,365 560,365"
                  fill="none"
                  stroke="#9CA3AF"
                  strokeWidth="4"
                  strokeDasharray="10 10"
                />
              )}
            </svg>
          )}

          {inputMode === 'camera' && airStatus?.handDetected && (
            <div
              className="absolute w-4 h-4 rounded-full pointer-events-none z-20 border-2 border-white"
              style={{
                left: `${airStatus.cursorX * 100}%`,
                top: `${airStatus.cursorY * 100}%`,
                transform: 'translate(-50%, -50%)',
                backgroundColor: airStatus.isDrawing ? strokeColor : 'var(--accent-secondary)',
              }}
            />
          )}

          <canvas
            ref={canvasRef}
            width={800}
            height={450}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            className="w-full aspect-[16/9] rounded-lg touch-none cursor-crosshair relative z-10"
          />
        </div>

        {inputMode === 'camera' && (
          <div
            className={`${childMode ? '' : 'lg:col-span-4'} rounded-xl border p-4 space-y-3`}
            style={{ backgroundColor: 'var(--surface-card)', borderColor: 'var(--border-subtle)' }}
          >
            <p className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--accent-primary)' }}>
              Air Drawing Camera
            </p>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full aspect-video rounded-lg object-cover border"
              style={{ borderColor: 'var(--border-subtle)', transform: 'scaleX(-1)' }}
            />
            <p className="text-xs" style={{ color: 'var(--text-body)' }}>
              Index finger up = Draw · Two fingers = Erase · Open hand = Clear
            </p>
            {airStatus && (
              <p className="text-xs font-medium" style={{ color: 'var(--text-heading)' }}>
                Gesture: {airStatus.handDetected ? airStatus.gesture : 'No hand detected'}
              </p>
            )}
          </div>
        )}
      </div>

      {webcamError && (
        <p className="text-xs" style={{ color: 'var(--accent-secondary)' }}>
          {webcamError}
        </p>
      )}

      {/* Footer Actions */}
      <div
        className="rounded-xl border p-4 flex flex-wrap items-center justify-between gap-4"
        style={{ backgroundColor: 'var(--surface-card)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-6 text-sm">
          <span>
            Strokes: <strong>{strokesCompleted}</strong>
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

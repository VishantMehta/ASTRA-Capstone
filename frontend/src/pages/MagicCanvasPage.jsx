import { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { Camera, CameraOff, RotateCcw, Save } from 'lucide-react';
import { apiRequest } from '../utils/api';

const PALETTE = [
  { label: 'Teal', value: '#1F6E66' },
  { label: 'Slate Blue', value: '#4A6B82' },
  { label: 'Terracotta', value: '#C86D51' },
  { label: 'Charcoal', value: '#2C3539' },
];

const SHAPES = ['Circle', 'Square', 'Triangle'];

export default function MagicCanvasPage() {
  const token = useSelector((state) => state.auth.token);
  const childMode = useSelector((state) => state.ui.childMode);

  const canvasRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const drawingRef = useRef(false);

  const [mode, setMode] = useState('free'); // 'free' | 'trace'
  const [traceShape, setTraceShape] = useState('Circle');
  const [strokeColor, setStrokeColor] = useState('#1F6E66');
  const [strokesCompleted, setStrokesCompleted] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [webcamEnabled, setWebcamEnabled] = useState(false);
  const [webcamError, setWebcamError] = useState('');
  const [saveMessage, setSaveMessage] = useState('');

  useEffect(() => {
    const timer = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const toggleWebcam = async () => {
    if (webcamEnabled) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      setWebcamEnabled(false);
      return;
    }

    setWebcamError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setWebcamEnabled(true);
    } catch {
      setWebcamError('Camera access was not granted. Pointer and touch drawing remain ready.');
    }
  };

  const getCoords = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e) => {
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
    if (!drawingRef.current) return;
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
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-semibold">Magic Canvas</h1>
        <p className="text-sm" style={{ color: 'var(--text-body)' }}>
          Draw freely or trace simple shapes at your own pace.
        </p>
      </div>

      {/* Controls Bar */}
      <div
        className="rounded-xl border p-4 flex flex-wrap items-center justify-between gap-4"
        style={{ backgroundColor: 'var(--surface-card)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMode('free')}
            className="px-4 py-2 rounded-lg border text-sm font-medium cursor-pointer"
            style={{
              backgroundColor: mode === 'free' ? 'var(--accent-primary)' : 'var(--bg-primary)',
              color: mode === 'free' ? '#FFFFFF' : 'var(--text-heading)',
              borderColor: mode === 'free' ? 'var(--accent-primary)' : 'var(--border-subtle)',
            }}
          >
            Free Draw
          </button>
          <button
            type="button"
            onClick={() => setMode('trace')}
            className="px-4 py-2 rounded-lg border text-sm font-medium cursor-pointer"
            style={{
              backgroundColor: mode === 'trace' ? 'var(--accent-primary)' : 'var(--bg-primary)',
              color: mode === 'trace' ? '#FFFFFF' : 'var(--text-heading)',
              borderColor: mode === 'trace' ? 'var(--accent-primary)' : 'var(--border-subtle)',
            }}
          >
            Trace Shape
          </button>

          {mode === 'trace' && (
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
                borderColor: strokeColor === c.value ? '#111827' : 'transparent',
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

      {/* Canvas & Optional OpenCV/MediaPipe Webcam Hook */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div
          className={`${webcamEnabled && !childMode ? 'lg:col-span-8' : 'lg:col-span-12'} rounded-xl border p-4 relative`}
          style={{ backgroundColor: 'var(--bg-primary)', borderColor: 'var(--border-subtle)' }}
        >
          {mode === 'trace' && (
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

        {webcamEnabled && !childMode && (
          <div
            className="lg:col-span-4 rounded-xl border p-4 space-y-3"
            style={{ backgroundColor: 'var(--surface-card)', borderColor: 'var(--border-subtle)' }}
          >
            <p className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--accent-primary)' }}>
              OpenCV / MediaPipe Stream Hook
            </p>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full aspect-video rounded-lg object-cover border"
              style={{ borderColor: 'var(--border-subtle)' }}
            />
            <p className="text-xs" style={{ color: 'var(--text-body)' }}>
              Camera feed attached for finger-tracking telemetry.
            </p>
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

        <div className="flex flex-wrap items-center gap-3">
          {!childMode && (
            <button
              type="button"
              onClick={toggleWebcam}
              className="px-4 py-2.5 rounded-lg border text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-primary)' }}
            >
              {webcamEnabled ? <CameraOff className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
              <span>{webcamEnabled ? 'Detach Camera' : 'Attach Camera Stream'}</span>
            </button>
          )}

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
      </div>

      {saveMessage && (
        <p className="text-sm text-center" style={{ color: 'var(--text-body)' }}>
          {saveMessage}
        </p>
      )}
    </main>
  );
}

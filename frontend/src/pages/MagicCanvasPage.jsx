import { useCallback, useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { Camera, Download, Eraser, Hand, RotateCcw } from 'lucide-react';
import { apiRequest } from '../utils/api';
import { PlayShell, Stat, SaveBar } from '../components/Playful';

const PALETTE = [
  { label: 'Red', value: '#EF4444' },
  { label: 'Orange', value: '#F97316' },
  { label: 'Yellow', value: '#FACC15' },
  { label: 'Green', value: '#22C55E' },
  { label: 'Blue', value: '#3B82F6' },
  { label: 'Purple', value: '#8B5CF6' },
  { label: 'Pink', value: '#EC4899' },
  { label: 'Black', value: '#1F2937' },
];

const BRUSHES = [
  { label: 'Small', size: 6 },
  { label: 'Medium', size: 12 },
  { label: 'Big', size: 24 },
];

const CLEAR_HOLD_MS = 1000;

const SHAPES = ['Circle', 'Square', 'Triangle'];
const ML_WS_BASE = (import.meta.env.VITE_ML_WS_URL || 'ws://localhost:8000').replace(/\/$/, '');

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
  const strokeColorRef = useRef('#3B82F6');
  const brushSizeRef = useRef(12);
  const clearSinceRef = useRef(null);

  const [inputMode, setInputMode] = useState('pointer'); // 'pointer' | 'camera'
  const [drawMode, setDrawMode] = useState('free'); // 'free' | 'trace'
  const [traceShape, setTraceShape] = useState('Circle');
  const [strokeColor, setStrokeColor] = useState('#3B82F6');
  const [brushSize, setBrushSize] = useState(12);
  const [erasing, setErasing] = useState(false);
  const [strokesCompleted, setStrokesCompleted] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [webcamError, setWebcamError] = useState('');
  const [airStatus, setAirStatus] = useState(null);
  const [mlSource, setMlSource] = useState(null);
  const [saveMessage, setSaveMessage] = useState('');

  useEffect(() => {
    strokeColorRef.current = strokeColor;
    brushSizeRef.current = brushSize;
  }, [strokeColor, brushSize]);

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

    // The open hand must be held, so a passing wave does not wipe the picture.
    if (res.gesture !== 'clear') clearSinceRef.current = null;
    else if (!clearSinceRef.current) clearSinceRef.current = Date.now();

    if (res.gesture === 'clear' && Date.now() - clearSinceRef.current >= CLEAR_HOLD_MS) {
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
        ctx.lineWidth = 40;
      } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = strokeColorRef.current;
        ctx.lineWidth = brushSizeRef.current;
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
    canvas.setPointerCapture(e.pointerId);
    ctx.globalCompositeOperation = erasing ? 'destination-out' : 'source-over';
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = erasing ? 40 : brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y);
    ctx.stroke(); // a single tap leaves a dot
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

  const downloadPicture = () => {
    const source = canvasRef.current;
    const out = document.createElement('canvas');
    out.width = source.width;
    out.height = source.height;
    const ctx = out.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(source, 0, 0);
    const link = document.createElement('a');
    link.href = out.toDataURL('image/png');
    link.download = 'my-magic-drawing.png';
    link.click();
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
            stars: Math.min(5, Math.floor(strokesCompleted / 3)),
          },
        }),
      });
      setSaveMessage(`Session saved (Focus score: ${telemetry.focusScore}%).`);
    } catch (err) {
      setSaveMessage(err.message);
    }
  };

  const stars = Math.min(5, Math.floor(strokesCompleted / 3));
  const gestureText = {
    draw: '☝️ Drawing!',
    erase: '✌️ Erasing',
    clear: '🖐️ Hold still to clear…',
    idle: '✊ Resting',
  };

  return (
    <PlayShell
      tone="canvas"
      emoji="🎨"
      title="Magic Canvas"
      subtitle="Paint with your finger, or draw in the air!"
      engine={!childMode && mlSource && (mlSource === 'python-ml' ? 'Engine: Python ML (MediaPipe)' : 'Engine: offline')}
    >
      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" aria-pressed={inputMode === 'pointer'} onClick={() => handleSelectInputMode('pointer')} className="play-btn">
          <Hand className="w-5 h-5" /> Finger / Mouse
        </button>
        <button type="button" aria-pressed={inputMode === 'camera'} onClick={() => inputMode !== 'camera' && handleSelectInputMode('camera')} className="play-btn">
          <Camera className="w-5 h-5" /> Air Magic
        </button>
        <button type="button" aria-pressed={drawMode === 'free'} onClick={() => setDrawMode('free')} className="play-btn">
          🖌️ Free Draw
        </button>
        <button type="button" aria-pressed={drawMode === 'trace'} onClick={() => setDrawMode('trace')} className="play-btn">
          ✏️ Trace
        </button>
        {drawMode === 'trace' && SHAPES.map((s) => (
          <button key={s} type="button" aria-pressed={traceShape === s} onClick={() => setTraceShape(s)} className="play-btn">
            {s}
          </button>
        ))}
      </div>

      <div className="play-card flex flex-wrap items-center justify-center gap-4">
        {PALETTE.map((c) => (
          <button
            key={c.value}
            type="button"
            aria-label={`Color ${c.label}`}
            aria-pressed={!erasing && strokeColor === c.value}
            onClick={() => { setStrokeColor(c.value); setErasing(false); }}
            className="play-swatch"
            style={{ backgroundColor: c.value }}
          />
        ))}
        {BRUSHES.map((b) => (
          <button key={b.label} type="button" aria-label={`${b.label} brush`} aria-pressed={brushSize === b.size} onClick={() => setBrushSize(b.size)} className="play-btn">
            <span className="block rounded-full" style={{ width: b.size, height: b.size, backgroundColor: strokeColor }} />
          </button>
        ))}
        {inputMode === 'pointer' && (
          <button type="button" aria-pressed={erasing} onClick={() => setErasing((v) => !v)} className="play-btn">
            <Eraser className="w-5 h-5" /> Eraser
          </button>
        )}
        <button type="button" onClick={clearCanvas} className="play-btn">
          <RotateCcw className="w-5 h-5" /> Clear
        </button>
        <button type="button" onClick={downloadPicture} className="play-btn">
          <Download className="w-5 h-5" /> Keep Picture
        </button>
      </div>

      <div className={`grid grid-cols-1 ${inputMode === 'camera' ? 'lg:grid-cols-12' : ''} gap-5`}>
        <div className={`${inputMode === 'camera' ? 'lg:col-span-8' : ''} play-card self-start`}>
          <div className="relative aspect-[16/9]">
            {drawMode === 'trace' && (
              <svg viewBox="0 0 800 450" className="w-full h-full absolute inset-0 pointer-events-none">
                {traceShape === 'Circle' && <circle cx="400" cy="225" r="160" fill="none" stroke="#9CA3AF" strokeWidth="8" strokeDasharray="18 16" />}
                {traceShape === 'Square' && <rect x="250" y="75" width="300" height="300" fill="none" stroke="#9CA3AF" strokeWidth="8" strokeDasharray="18 16" />}
                {traceShape === 'Triangle' && <polygon points="400,60 220,380 580,380" fill="none" stroke="#9CA3AF" strokeWidth="8" strokeDasharray="18 16" />}
              </svg>
            )}
            <canvas
              ref={canvasRef}
              width={800}
              height={450}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="w-full h-full touch-none cursor-crosshair relative z-10"
            />
            {inputMode === 'camera' && airStatus?.handDetected && (
              <div
                className="absolute w-6 h-6 rounded-full pointer-events-none z-20 border-4 border-white shadow-lg"
                style={{
                  left: `${airStatus.cursorX * 100}%`,
                  top: `${airStatus.cursorY * 100}%`,
                  transform: 'translate(-50%, -50%)',
                  backgroundColor: airStatus.isDrawing ? strokeColor : '#9CA3AF',
                }}
              />
            )}
          </div>
        </div>

        {inputMode === 'camera' && (
          <div className="lg:col-span-4 play-card space-y-3 self-start">
            <div className="play-stage aspect-video">
              <video ref={videoRef} autoPlay playsInline muted />
            </div>
            <p className="text-xl font-bold text-center" role="status">
              {mlSource === 'fallback'
                ? 'The hand helper is resting. Ask a grown-up to start it.'
                : airStatus?.handDetected ? gestureText[airStatus.gesture] : '👋 Show me your hand!'}
            </p>
            <p className="text-center">☝️ Draw · ✌️ Erase · 🖐️ Hold to clear</p>
          </div>
        )}
      </div>

      {webcamError && <p className="play-card text-center">{webcamError}</p>}

      <SaveBar onSave={handleSaveSession} message={saveMessage}>
        <Stat emoji="⭐" label="Stars" value={'★'.repeat(stars) + '☆'.repeat(5 - stars)} />
        <Stat emoji="🖍️" label="Lines" value={strokesCompleted} />
        <Stat emoji="⏰" label="Time" value={`${elapsedSeconds}s`} />
      </SaveBar>
    </PlayShell>
  );
}

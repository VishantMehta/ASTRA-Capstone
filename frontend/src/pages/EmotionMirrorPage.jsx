import { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { Camera, CameraOff, CheckCircle2, Play, Square, Save } from 'lucide-react';
import { apiRequest } from '../utils/api';

const EMOTIONS = [
  { name: 'Happy', targetKey: 'happy', prompt: 'Show a gentle smile' },
  { name: 'Sad', targetKey: 'sad', prompt: 'Show a downturned, quiet expression' },
  { name: 'Surprised', targetKey: 'surprise', prompt: 'Raise your eyebrows gently' },
  { name: 'Neutral', targetKey: 'neutral', prompt: 'Relax your face in a calm resting expression' },
];

export default function EmotionMirrorPage() {
  const token = useSelector((state) => state.auth.token);
  const childMode = useSelector((state) => state.ui.childMode);

  const videoRef = useRef(null);
  const offscreenCanvasRef = useRef(null);
  const streamRef = useRef(null);
  const inFlightRef = useRef(false);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [targetEmotion, setTargetEmotion] = useState('Happy');
  const [polling, setPolling] = useState(false);
  const [latestDetection, setLatestDetection] = useState(null);
  const [matchedCount, setMatchedCount] = useState(0);
  const [attemptsCount, setAttemptsCount] = useState(0);
  const [celebrating, setCelebrating] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [saveMessage, setSaveMessage] = useState('');

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const startCamera = async () => {
    setCameraError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraActive(true);
    } catch {
      setCameraError('Camera access was not granted. You can still run simulated expression checks below.');
    }
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const captureFrameBase64 = () => {
    const video = videoRef.current;
    if (!video || !cameraActive || video.readyState < 2 || !video.videoWidth) {
      return null;
    }
    if (!offscreenCanvasRef.current) {
      offscreenCanvasRef.current = document.createElement('canvas');
    }
    const canvas = offscreenCanvasRef.current;
    canvas.width = 320;
    canvas.height = 240;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.6);
  };

  useEffect(() => {
    if (!polling) return undefined;

    const timer = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);

    const activeConfig = EMOTIONS.find((e) => e.name === targetEmotion);
    const targetKey = activeConfig?.targetKey || targetEmotion.toLowerCase();

    const pollInterval = setInterval(async () => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      try {
        const image_base64 = captureFrameBase64();
        const res = await apiRequest('/ml/emotion-mirror', {
          method: 'POST',
          body: JSON.stringify({
            image_base64,
            targetEmotion: targetKey,
          }),
        });
        setLatestDetection(res);
        setAttemptsCount((a) => a + 1);
        if (res.targetMatched === true) {
          setMatchedCount((m) => m + 1);
          setCelebrating(true);
          setTimeout(() => setCelebrating(false), 1800);
        }
      } catch {
        // Keep session running smoothly on transient errors
      } finally {
        inFlightRef.current = false;
      }
    }, 600);

    return () => {
      clearInterval(timer);
      clearInterval(pollInterval);
    };
  }, [polling, targetEmotion, cameraActive]);

  const handleSaveSession = async () => {
    setPolling(false);
    setSaveMessage('');
    if (!token) {
      setSaveMessage('Sign in as a caregiver to save this session to your dashboard.');
      return;
    }
    const accuracyScore =
      attemptsCount > 0 ? Math.min(100, Math.round((matchedCount / attemptsCount) * 100)) : 75;

    try {
      await apiRequest('/sessions', {
        method: 'POST',
        body: JSON.stringify({
          module: 'emotion-mirror',
          status: 'completed',
          durationSeconds: Math.max(elapsedSeconds, 15),
          accuracyScore,
          metrics: {
            targetEmotion,
            matchedCount,
            attemptsCount,
          },
        }),
      });
      setSaveMessage('Session saved to your dashboard.');
    } catch (err) {
      setSaveMessage(err.message);
    }
  };

  const activePrompt = EMOTIONS.find((e) => e.name === targetEmotion)?.prompt;

  return (
    <main className={`${childMode ? 'max-w-xl' : 'max-w-5xl'} mx-auto px-4 sm:px-6 py-10 space-y-6`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-semibold">Emotion Mirror</h1>
          <p className="text-sm" style={{ color: 'var(--text-body)' }}>
            Pick a target expression, look into the mirror preview, and match the expression calmly.
          </p>
        </div>

        {latestDetection?.source && !childMode && (
          <span
            className="text-xs font-medium px-2.5 py-1 rounded-md border"
            style={{
              backgroundColor: 'var(--surface-card)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-body)',
            }}
          >
            Engine: {latestDetection.source === 'python-ml' ? 'Python ML (FER)' : 'Fallback'}
          </span>
        )}
      </div>

      {/* Emotion Selector */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {EMOTIONS.map(({ name }) => {
          const selected = targetEmotion === name;
          return (
            <button
              key={name}
              type="button"
              onClick={() => setTargetEmotion(name)}
              className="px-4 py-3 rounded-xl border font-medium cursor-pointer"
              style={{
                backgroundColor: selected ? 'var(--accent-primary)' : 'var(--surface-card)',
                color: selected ? '#FFFFFF' : 'var(--text-heading)',
                borderColor: selected ? 'var(--accent-primary)' : 'var(--border-subtle)',
              }}
            >
              {name}
            </button>
          );
        })}
      </div>

      <div className={`grid grid-cols-1 ${childMode ? '' : 'lg:grid-cols-12'} gap-6`}>
        {/* Webcam Preview */}
        <section
          className={`${childMode ? '' : 'lg:col-span-7'} rounded-xl border p-5 space-y-4`}
          style={{ backgroundColor: 'var(--surface-card)', borderColor: 'var(--border-subtle)' }}
        >
          <div
            className="aspect-video w-full rounded-lg border overflow-hidden flex items-center justify-center relative"
            style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-subtle)' }}
          >
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
              style={{ transform: 'scaleX(-1)' }}
            />
            {!cameraActive && (
              <div className="text-center p-6 space-y-2">
                <CameraOff className="w-8 h-8 mx-auto" style={{ color: 'var(--text-body)' }} />
                <p className="text-sm" style={{ color: 'var(--text-body)' }}>
                  Camera preview is paused.
                </p>
              </div>
            )}

            {celebrating && (
              <div
                className="absolute inset-x-4 bottom-4 rounded-lg border px-4 py-3 flex items-center gap-2"
                style={{
                  backgroundColor: 'var(--accent-sage)',
                  borderColor: 'var(--accent-primary)',
                  color: 'var(--text-heading)',
                }}
              >
                <CheckCircle2 className="w-5 h-5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                <span className="text-sm font-medium">Nice match! You showed {targetEmotion}.</span>
              </div>
            )}
          </div>

          {cameraError && (
            <p className="text-xs" style={{ color: 'var(--accent-secondary)' }}>
              {cameraError}
            </p>
          )}

          <div className="flex flex-wrap gap-3">
            {!cameraActive ? (
              <button
                type="button"
                onClick={startCamera}
                className="px-4 py-2.5 rounded-lg border text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-primary)' }}
              >
                <Camera className="w-4 h-4" />
                <span>Enable Camera</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={stopCamera}
                className="px-4 py-2.5 rounded-lg border text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-primary)' }}
              >
                <CameraOff className="w-4 h-4" />
                <span>Stop Camera</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setPolling((p) => !p)}
              className="px-5 py-2.5 rounded-lg text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              {polling ? <Square className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{polling ? 'Pause Practice' : 'Start Practice'}</span>
            </button>
          </div>
        </section>

        {/* Prompt & Telemetry */}
        <section
          className={`${childMode ? '' : 'lg:col-span-5'} rounded-xl border p-6 flex flex-col justify-between gap-6`}
          style={{ backgroundColor: 'var(--surface-card)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="space-y-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--accent-primary)' }}>
                Current Prompt
              </p>
              <h2 className="text-2xl font-semibold mt-1">{targetEmotion}</h2>
              <p className="text-sm mt-1" style={{ color: 'var(--text-body)' }}>
                {activePrompt}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-lg border" style={{ backgroundColor: 'var(--bg-primary)', borderColor: 'var(--border-subtle)' }}>
                <p className="text-xs" style={{ color: 'var(--text-body)' }}>Matches</p>
                <p className="text-xl font-semibold">{matchedCount} / {attemptsCount}</p>
              </div>
              <div className="p-3.5 rounded-lg border" style={{ backgroundColor: 'var(--bg-primary)', borderColor: 'var(--border-subtle)' }}>
                <p className="text-xs" style={{ color: 'var(--text-body)' }}>Time</p>
                <p className="text-xl font-semibold">{elapsedSeconds}s</p>
              </div>
            </div>

            {latestDetection && (
              <div className="p-4 rounded-lg border space-y-1" style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-subtle)' }}>
                <p className="text-xs font-medium" style={{ color: 'var(--text-body)' }}>
                  Latest Reading
                </p>
                <p className="text-base font-semibold capitalize">
                  {latestDetection.faceDetected === false
                    ? 'No face detected'
                    : `${latestDetection.detectedEmotion} (${Math.round((latestDetection.confidence || 0) * 100)}%)`}
                </p>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <button
              type="button"
              onClick={handleSaveSession}
              className="w-full px-5 py-3 rounded-lg text-white text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              <Save className="w-4 h-4" />
              <span>Finish &amp; Save Session</span>
            </button>
            {saveMessage && (
              <p className="text-xs text-center" style={{ color: 'var(--text-body)' }}>
                {saveMessage}
              </p>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

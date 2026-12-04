import { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { Camera, CameraOff, Play, Square } from 'lucide-react';
import { apiRequest } from '../utils/api';
import { PlayShell, Stat, Celebration, SaveBar } from '../components/Playful';

const EMOTIONS = [
  { name: 'Happy', emoji: '😊', color: '#FFD84D', targetKey: 'happy', prompt: 'Show a gentle smile' },
  { name: 'Sad', emoji: '😢', color: '#8EC5FF', targetKey: 'sad', prompt: 'Show a downturned, quiet expression' },
  { name: 'Surprised', emoji: '😮', color: '#FFAD7A', targetKey: 'surprise', prompt: 'Raise your eyebrows gently' },
  { name: 'Neutral', emoji: '😌', color: '#9BE3B0', targetKey: 'neutral', prompt: 'Relax your face in a calm resting expression' },
];

export default function EmotionMirrorPage() {
  const token = useSelector((state) => state.auth.token);
  const childMode = useSelector((state) => state.ui.childMode);

  const videoRef = useRef(null);
  const offscreenCanvasRef = useRef(null);
  const streamRef = useRef(null);
  const inFlightRef = useRef(false);
  const holdRef = useRef(0);
  const celebrateTimerRef = useRef(null);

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
  const [stars, setStars] = useState(0);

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
      setCameraError('Camera access was not granted. Please allow the camera and try again.');
    }
  };

  useEffect(() => {
    return () => {
      stopCamera();
      clearTimeout(celebrateTimerRef.current);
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
    if (!polling || !cameraActive) return undefined;
    holdRef.current = 0;
    let cancelled = false;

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
        if (cancelled) return;
        setLatestDetection(res);
        // Offline fallback results are random, so they never count or reward.
        if (res.source !== 'python-ml') return;
        setAttemptsCount((a) => a + 1);
        if (res.targetMatched === true) {
          setMatchedCount((m) => m + 1);
          holdRef.current += 1;
          // One star for holding the face for two readings in a row.
          if (holdRef.current === 2) {
            setStars((s) => s + 1);
            setCelebrating(true);
            clearTimeout(celebrateTimerRef.current);
            celebrateTimerRef.current = setTimeout(() => setCelebrating(false), 2200);
          }
        } else {
          holdRef.current = 0;
        }
      } catch {
        // Keep session running smoothly on transient errors
      } finally {
        inFlightRef.current = false;
      }
    }, 600);

    return () => {
      cancelled = true;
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
    if (attemptsCount === 0) {
      setSaveMessage('Play with the camera first, then save your stars.');
      return;
    }
    const accuracyScore = Math.min(100, Math.round((matchedCount / attemptsCount) * 100));

    try {
      await apiRequest('/sessions', {
        method: 'POST',
        body: JSON.stringify({
          module: 'emotion-mirror',
          status: 'completed',
          durationSeconds: Math.max(elapsedSeconds, 15),
          accuracyScore,
          metrics: {
            stars,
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

  const active = EMOTIONS.find((e) => e.name === targetEmotion);
  const offline = latestDetection && latestDetection.source !== 'python-ml';

  let feedback = 'Turn on the camera and press Play!';
  if (cameraActive && polling) {
    if (offline) feedback = 'The face helper is resting. Ask a grown-up to start it.';
    else if (latestDetection?.faceDetected === false) feedback = 'Peek-a-boo! Move your face into the picture.';
    else if (latestDetection?.targetMatched) feedback = `Yay! That is a ${targetEmotion} face!`;
    else feedback = `${active.prompt}. You can do it!`;
  }

  return (
    <PlayShell
      tone="mirror"
      emoji="🪞"
      title="Emotion Mirror"
      subtitle="Pick a feeling and copy it with your face!"
      engine={!childMode && latestDetection?.source && (offline ? 'Engine: offline' : 'Engine: Python ML (FER)')}
    >
      <Celebration show={celebrating} />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {EMOTIONS.map(({ name, emoji, color }) => (
          <button
            key={name}
            type="button"
            aria-pressed={targetEmotion === name}
            onClick={() => setTargetEmotion(name)}
            className="play-btn play-tile"
            style={{ backgroundColor: color }}
          >
            <span className="play-emoji" aria-hidden="true">{emoji}</span>
            <span>{name}</span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-8 play-card space-y-4">
          <div className="play-stage aspect-video" style={{ border: `8px solid ${active.color}` }}>
            <video ref={videoRef} autoPlay playsInline muted className={cameraActive ? 'block' : 'hidden'} />
            {!cameraActive && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
                <span className="text-7xl" aria-hidden="true">{active.emoji}</span>
                <p className="font-semibold">Your magic mirror is sleeping</p>
              </div>
            )}
          </div>
          <p className="text-xl font-bold text-center" role="status">{feedback}</p>
          {cameraError && <p className="text-center">{cameraError}</p>}
          <div className="flex flex-wrap justify-center gap-4">
            <button type="button" onClick={cameraActive ? () => { stopCamera(); setPolling(false); } : startCamera} className="play-btn">
              {cameraActive ? <CameraOff className="w-5 h-5" /> : <Camera className="w-5 h-5" />}
              <span>{cameraActive ? 'Camera Off' : 'Camera On'}</span>
            </button>
            <button type="button" onClick={() => setPolling((v) => !v)} disabled={!cameraActive} className="play-btn play-btn-go">
              {polling ? <Square className="w-5 h-5" /> : <Play className="w-5 h-5" />}
              <span>{polling ? 'Pause' : 'Play'}</span>
            </button>
          </div>
        </section>

        <section className="lg:col-span-4 play-card space-y-4">
          <div className="text-center">
            <span className="text-7xl" aria-hidden="true">{active.emoji}</span>
            <h2 className="text-2xl">{targetEmotion}</h2>
            <p>{active.prompt}</p>
          </div>
          {EMOTIONS.map((e) => {
            const score = Math.round((latestDetection?.emotions?.[e.targetKey] || 0) * 100);
            return (
              <div key={e.name} className="flex items-center gap-2">
                <span className="text-2xl" role="img" aria-label={e.name}>{e.emoji}</span>
                <div className="play-meter flex-1">
                  <span style={{ width: `${score}%`, backgroundColor: e.color }} />
                </div>
                {!childMode && <span className="text-xs w-9 text-right">{score}%</span>}
              </div>
            );
          })}
        </section>
      </div>

      <SaveBar onSave={handleSaveSession} message={saveMessage}>
        <Stat emoji="⭐" label="Stars" value={stars} />
        {!childMode && <Stat emoji="🎯" label="Matches" value={`${matchedCount} / ${attemptsCount}`} />}
        <Stat emoji="⏰" label="Time" value={`${elapsedSeconds}s`} />
      </SaveBar>
    </PlayShell>
  );
}

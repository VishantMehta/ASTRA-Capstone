import { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { Volume2, Save } from 'lucide-react';
import { apiRequest } from '../utils/api';

const DRUM_PADS = [
  { id: 'bass', label: 'Warm Bass', freq: 110, type: 'sine', decay: 0.45 },
  { id: 'tom', label: 'Soft Tom', freq: 175, type: 'triangle', decay: 0.35 },
  { id: 'wood', label: 'Woodblock', freq: 330, type: 'sine', decay: 0.2 },
  { id: 'chime', label: 'Calm Chime', freq: 440, type: 'sine', decay: 0.55 },
];

export default function MagicDrumPage() {
  const token = useSelector((state) => state.auth.token);
  const childMode = useSelector((state) => state.ui.childMode);

  const audioCtxRef = useRef(null);
  const lastTapRef = useRef(null);

  const [volumeLimit, setVolumeLimit] = useState(0.45);
  const [beatsHit, setBeatsHit] = useState(0);
  const [activePad, setActivePad] = useState(null);
  const [latencies, setLatencies] = useState([]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [saveMessage, setSaveMessage] = useState('');

  useEffect(() => {
    const timer = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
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

  const triggerPad = (pad) => {
    const ctx = getAudioContext();
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = pad.type;
    osc.frequency.setValueAtTime(pad.freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, pad.freq * 0.65), now + pad.decay);

    // Soft attack & sensory-safe gain ceiling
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
  };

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
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-semibold">Magic Drum</h1>
        <p className="text-sm" style={{ color: 'var(--text-body)' }}>
          Tap the pads to explore gentle, volume-limited tones and steady rhythm.
        </p>
      </div>

      {/* Volume Limiter */}
      <div
        className="rounded-xl border p-4 flex flex-wrap items-center justify-between gap-4"
        style={{ backgroundColor: 'var(--surface-card)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-2.5">
          <Volume2 className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
          <label htmlFor="volume-limiter" className="text-sm font-medium">
            Sensory Volume Limiter ({Math.round((volumeLimit / 0.55) * 100)}%)
          </label>
        </div>
        <input
          id="volume-limiter"
          type="range"
          min="0.08"
          max="0.55"
          step="0.05"
          value={volumeLimit}
          onChange={(e) => setVolumeLimit(Number(e.target.value))}
          className="w-48 cursor-pointer"
        />
      </div>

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

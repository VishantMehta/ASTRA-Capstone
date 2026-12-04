import { Link } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';

export function PlayShell({ emoji, title, subtitle, tone, engine, children }) {
  return (
    <main className={`play play-${tone}`}>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        <header className="flex flex-wrap items-center gap-4">
          <Link to="/therapy" role="button" className="play-btn" aria-label="Back to activities">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <span className="play-mascot" aria-hidden="true">{emoji}</span>
          <div className="flex-1 min-w-48">
            <h1 className="text-3xl sm:text-4xl">{title}</h1>
            <p className="font-medium">{subtitle}</p>
          </div>
          {engine && <span className="play-card text-xs">{engine}</span>}
        </header>
        {children}
      </div>
    </main>
  );
}

export function Stat({ emoji, label, value }) {
  return (
    <div className="play-card flex items-center gap-2">
      <span className="text-2xl" aria-hidden="true">{emoji}</span>
      <div>
        <p className="text-xs font-medium">{label}</p>
        <p className="text-xl font-bold">{value}</p>
      </div>
    </div>
  );
}

export function Celebration({ show }) {
  if (!show) return null;
  return (
    <div className="play-confetti" aria-hidden="true">
      {['⭐', '🎈', '🌟', '🎉', '🌸', '⭐', '🦋', '🎈', '🌟', '🌈', '🎉', '⭐'].map((icon, i) => (
        <span key={i} style={{ left: `${4 + i * 8}%`, animationDelay: `${(i % 4) * 0.15}s` }}>{icon}</span>
      ))}
    </div>
  );
}

export function SaveBar({ onSave, message, children }) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-3">{children}</div>
        <button type="button" onClick={onSave} className="play-btn play-btn-go">
          <Save className="w-5 h-5" />
          <span>Finish &amp; Save</span>
        </button>
      </div>
      {message && <p className="play-card text-center font-semibold" role="status">{message}</p>}
    </div>
  );
}

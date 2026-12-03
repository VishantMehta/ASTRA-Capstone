import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Smile, Brush, Music, ArrowRight } from 'lucide-react';

const MODULES = [
  {
    id: 'emotion-mirror',
    title: 'Emotion Mirror',
    to: '/therapy/emotion-mirror',
    icon: Smile,
    focus: 'Social & Emotional Recognition',
    description: 'Practice recognizing and matching facial expressions with calm visual cues.',
  },
  {
    id: 'magic-canvas',
    title: 'Magic Canvas',
    to: '/therapy/magic-canvas',
    icon: Brush,
    focus: 'Fine Motor & Visual Focus',
    description: 'Trace simple shapes or draw freely with optional camera tracking.',
  },
  {
    id: 'magic-drum',
    title: 'Magic Drum',
    to: '/therapy/magic-drum',
    icon: Music,
    focus: 'Auditory & Rhythm Timing',
    description: 'Tap soft, volume-limited drum pads to practice steady rhythm and response.',
  },
];

export default function TherapyHubPage() {
  const childMode = useSelector((state) => state.ui.childMode);

  return (
    <main className={`${childMode ? 'max-w-xl' : 'max-w-6xl'} mx-auto px-4 sm:px-6 py-10 space-y-8`}>
      <div className="space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-semibold">Guided Therapy Activities</h1>
        <p className="text-sm" style={{ color: 'var(--text-body)' }}>
          {childMode
            ? 'Pick one activity below to begin.'
            : 'Choose a sensory-friendly activity below. Completed sessions are logged to your dashboard.'}
        </p>
      </div>

      <div className={`grid grid-cols-1 ${childMode ? '' : 'md:grid-cols-3'} gap-5`}>
        {MODULES.map(({ id, title, to, icon: Icon, focus, description }) => (
          <div
            key={id}
            className="rounded-xl border p-6 flex flex-col justify-between gap-5"
            style={{
              backgroundColor: 'var(--surface-card)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                {!childMode && (
                  <span
                    className="text-xs font-medium px-2.5 py-1 rounded-md"
                    style={{ backgroundColor: 'var(--bg-secondary)', color: 'var(--text-heading)' }}
                  >
                    {focus}
                  </span>
                )}
                <Icon className="w-6 h-6" style={{ color: 'var(--accent-primary)' }} />
              </div>
              <h2 className="text-xl font-semibold">{title}</h2>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-body)' }}>
                {description}
              </p>
            </div>

            <Link
              to={to}
              role="button"
              className="w-full px-5 py-3 rounded-lg text-white font-medium inline-flex items-center justify-center gap-2"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              <span>Start {title}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ))}
      </div>
    </main>
  );
}

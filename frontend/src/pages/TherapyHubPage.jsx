import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';

const MODULES = [
  { id: 'emotion-mirror', title: 'Emotion Mirror', emoji: '😊', color: '#FF9EC1', focus: 'Social & Emotional Recognition', description: 'Make funny faces and match the feelings!' },
  { id: 'magic-canvas', title: 'Magic Canvas', emoji: '🎨', color: '#7EE0A1', focus: 'Fine Motor & Visual Focus', description: 'Paint rainbows with your finger in the air!' },
  { id: 'magic-drum', title: 'Magic Drum', emoji: '🥁', color: '#B9A2FF', focus: 'Auditory & Rhythm Timing', description: 'Tap the drums, collect stars and grow a garden!' },
];

export default function TherapyHubPage() {
  const childMode = useSelector((state) => state.ui.childMode);

  return (
    <main className="play play-hub">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        <header className="text-center space-y-2">
          <h1 className="text-4xl sm:text-5xl">🌈 Let&apos;s Play!</h1>
          <p className="text-lg font-medium">Pick a game to start.</p>
        </header>

        <div className={`grid grid-cols-1 ${childMode ? '' : 'md:grid-cols-3'} gap-6`}>
          {MODULES.map(({ id, title, emoji, color, focus, description }) => (
            <section key={id} className="play-card flex flex-col items-center text-center gap-4">
              <div className="w-full rounded-2xl py-6" style={{ backgroundColor: color }}>
                <span className="play-mascot" aria-hidden="true">{emoji}</span>
              </div>
              <h2 className="text-2xl">{title}</h2>
              <p className="font-medium flex-1">{description}</p>
              {!childMode && <p className="text-xs">{focus}</p>}
              <Link to={`/therapy/${id}`} role="button" className="play-btn play-btn-go w-full">
                ▶ Play {title}
              </Link>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}

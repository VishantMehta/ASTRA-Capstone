import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  ClipboardCheck,
  Smile,
  Brush,
  Music,
  ArrowRight,
  LineChart,
  Users,
  Info,
} from 'lucide-react';

const STEPS = [
  {
    number: '01',
    title: 'Screen',
    description: 'Answer 10 behavioral questions to see a preliminary risk level.',
    icon: ClipboardCheck,
  },
  {
    number: '02',
    title: 'Practice',
    description: 'Use calm, guided activities for emotion recognition, drawing, and rhythm.',
    icon: Smile,
  },
  {
    number: '03',
    title: 'Track',
    description: 'Review day-by-day accuracy, session duration, and consistency.',
    icon: LineChart,
  },
  {
    number: '04',
    title: 'Connect',
    description: 'Find verified therapists, clinics, and support centers near you.',
    icon: Users,
  },
];

const MODULES = [
  {
    title: 'Emotion Mirror',
    to: '/therapy/emotion-mirror',
    icon: Smile,
    tag: 'Social & Facial Cues',
    description: 'Practice recognizing and matching expressions like happy, sad, and surprised at a steady pace.',
  },
  {
    title: 'Magic Canvas',
    to: '/therapy/magic-canvas',
    icon: Brush,
    tag: 'Fine Motor & Focus',
    description: 'Trace simple shapes or draw freely on a quiet, uncluttered canvas with optional camera tracking.',
  },
  {
    title: 'Magic Drum',
    to: '/therapy/magic-drum',
    icon: Music,
    tag: 'Auditory & Rhythm',
    description: 'Tap soft, volume-limited drum pads to practice timing and cause-and-effect.',
  },
];

export default function LandingPage() {
  const childMode = useSelector((state) => state.ui.childMode);

  if (childMode) {
    return (
      <main className="max-w-xl mx-auto px-4 py-12 space-y-6">
        <section
          className="rounded-xl border p-8 text-center space-y-6"
          style={{
            backgroundColor: 'var(--surface-card)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <h1 className="text-3xl font-semibold">Ready for Today&apos;s Activity?</h1>
          <p>Choose an activity below to start.</p>
          <div className="space-y-4">
            {MODULES.map(({ title, to, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                role="button"
                className="w-full px-6 py-4 rounded-xl text-white font-medium flex items-center justify-center gap-3"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                <Icon className="w-6 h-6" />
                <span>{title}</span>
              </Link>
            ))}
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-16">
      {/* Editorial Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-8 space-y-6">
          <div className="flex items-center gap-3">
            <span
              className="w-7 h-[2px] inline-block"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            />
            <span
              className="text-xs font-semibold uppercase tracking-[0.14em]"
              style={{ color: 'var(--accent-primary)' }}
            >
              Preliminary Screening &amp; Daily Caregiver Support
            </span>
          </div>

          <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight leading-[1.12]">
            Structured daily support for autistic children and their caregivers.
          </h1>

          <p className="text-lg leading-relaxed max-w-2xl" style={{ color: 'var(--text-body)' }}>
            ASTRA brings together a 10-question behavioral screener, sensory-friendly practice activities, day-by-day progress charts, and a verified directory of Indian specialists in one calm workspace.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <Link
              to="/screener"
              className="px-6 py-3 rounded-lg text-white font-medium inline-flex items-center gap-2"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              <span>Start Preliminary Screener</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <Link
              to="/login"
              className="px-6 py-3 rounded-lg font-medium border inline-flex items-center gap-2"
              style={{
                backgroundColor: 'var(--surface-card)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-heading)',
              }}
            >
              Caregiver Login
            </Link>
          </div>
        </div>

        {/* Crisp Architectural Summary Card */}
        <aside
          className="lg:col-span-4 rounded-xl border p-6 space-y-4"
          style={{
            backgroundColor: 'var(--surface-card)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <p className="text-xs font-semibold uppercase tracking-[0.12em]" style={{ color: 'var(--text-body)' }}>
            Platform Overview
          </p>
          <div className="space-y-3 divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="pt-1 flex items-center justify-between text-sm">
              <span style={{ color: 'var(--text-body)' }}>Screener</span>
              <span className="font-semibold" style={{ color: 'var(--text-heading)' }}>Q-CHAT-10</span>
            </div>
            <div className="pt-3 flex items-center justify-between text-sm">
              <span style={{ color: 'var(--text-body)' }}>Practice Modules</span>
              <span className="font-semibold" style={{ color: 'var(--text-heading)' }}>3 Guided Activities</span>
            </div>
            <div className="pt-3 flex items-center justify-between text-sm">
              <span style={{ color: 'var(--text-body)' }}>Sensory View</span>
              <span className="font-semibold" style={{ color: 'var(--text-heading)' }}>Child Mode Ready</span>
            </div>
          </div>
        </aside>
      </section>

      {/* Non-diagnostic Disclaimer */}
      <section
        className="rounded-xl border p-4 sm:p-5 flex items-start gap-3"
        style={{
          backgroundColor: 'var(--bg-secondary)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <Info className="w-5 h-5 mt-0.5 shrink-0" style={{ color: 'var(--accent-secondary)' }} />
        <p className="text-sm leading-relaxed" style={{ color: 'var(--text-body)' }}>
          <strong style={{ color: 'var(--text-heading)' }}>Important Notice:</strong> ASTRA is a preliminary screening and home-practice aid. It does not provide a medical or clinical diagnosis. Always consult a qualified pediatrician, child psychologist, or developmental specialist for formal evaluation.
        </p>
      </section>

      {/* 4-Step Workflow */}
      <section className="space-y-6">
        <div className="space-y-1">
          <h2 className="text-2xl font-semibold tracking-tight">How ASTRA Works</h2>
          <p className="text-sm" style={{ color: 'var(--text-body)' }}>
            Four clear steps from initial screening to daily practice and specialist support.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {STEPS.map(({ number, title, description, icon: Icon }) => (
            <div
              key={number}
              className="rounded-xl border p-6 space-y-3"
              style={{
                backgroundColor: 'var(--surface-card)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold tracking-wider" style={{ color: 'var(--accent-primary)' }}>
                  STEP {number}
                </span>
                <Icon className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
              </div>
              <h3 className="text-lg font-semibold">{title}</h3>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-body)' }}>
                {description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive Module Previews */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-2xl font-semibold tracking-tight">Guided Practice Modules</h2>
            <p className="text-sm" style={{ color: 'var(--text-body)' }}>
              Designed to work in both Caregiver Mode and low-stimulation Child Mode.
            </p>
          </div>
          <Link
            to="/therapy"
            className="text-sm font-medium inline-flex items-center gap-1"
            style={{ color: 'var(--accent-primary)' }}
          >
            <span>Open Activity Hub</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {MODULES.map(({ title, to, icon: Icon, tag, description }) => (
            <Link
              key={to}
              to={to}
              className="rounded-xl border p-6 flex flex-col justify-between gap-5"
              style={{
                backgroundColor: 'var(--surface-card)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span
                    className="text-xs font-medium px-2.5 py-1 rounded-md"
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      color: 'var(--text-heading)',
                    }}
                  >
                    {tag}
                  </span>
                  <Icon className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
                </div>
                <h3 className="text-lg font-semibold">{title}</h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-body)' }}>
                  {description}
                </p>
              </div>
              <span
                className="text-sm font-medium inline-flex items-center gap-1"
                style={{ color: 'var(--accent-primary)' }}
              >
                <span>Open Module</span>
                <ArrowRight className="w-4 h-4" />
              </span>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}

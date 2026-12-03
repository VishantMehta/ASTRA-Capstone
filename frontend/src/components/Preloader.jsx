import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';

export default function Preloader() {
  const childMode = useSelector((state) => state.ui.childMode);
  const [visible, setVisible] = useState(() => {
    if (typeof window === 'undefined') return false;
    return !sessionStorage.getItem('astra_preloader_seen');
  });
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (childMode) {
      sessionStorage.setItem('astra_preloader_seen', '1');
      setVisible(false);
      return undefined;
    }
    if (!visible) return undefined;

    const fadeTimer = setTimeout(() => setFading(true), 1650);
    const hideTimer = setTimeout(() => {
      sessionStorage.setItem('astra_preloader_seen', '1');
      setVisible(false);
    }, 2050);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, [childMode, visible]);

  if (!visible || childMode) return null;

  return (
    <div
      aria-label="Loading ASTRA"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 transition-opacity duration-400 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{ backgroundColor: 'var(--bg-primary)' }}
    >
      {/* Rotating Star Mark */}
      <div className="w-16 h-16 flex items-center justify-center astra-star-spin">
        <svg viewBox="0 0 64 64" className="w-full h-full" fill="none" aria-hidden="true">
          <circle
            cx="32"
            cy="32"
            r="26"
            stroke="var(--border-subtle)"
            strokeWidth="1.5"
            strokeDasharray="6 6"
          />
          <path
            d="M32 8L37.2 26.8L56 32L37.2 37.2L32 56L26.8 37.2L8 32L26.8 26.8L32 8Z"
            fill="var(--accent-primary)"
          />
          <circle cx="32" cy="32" r="4.5" fill="var(--bg-primary)" />
          <circle cx="49" cy="15" r="3" fill="var(--accent-secondary)" />
        </svg>
      </div>

      {/* Revealed ASTRA Wordmark */}
      <span
        className="text-xl font-bold uppercase astra-wordmark-in"
        style={{
          fontFamily: 'var(--font-heading)',
          color: 'var(--text-heading)',
        }}
      >
        ASTRA
      </span>
    </div>
  );
}

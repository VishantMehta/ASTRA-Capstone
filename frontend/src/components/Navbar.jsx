import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  ShieldCheck,
  Sparkles,
  LogOut,
  LayoutDashboard,
  ClipboardList,
  BookOpen,
  HeartHandshake,
  Moon,
  Sun,
} from 'lucide-react';
import { setChildMode, toggleTheme } from '../store/uiSlice';
import { logout } from '../store/authSlice';

function AstraLogoMark() {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect
        x="1"
        y="1"
        width="26"
        height="26"
        rx="7"
        stroke="var(--accent-primary)"
        strokeWidth="1.5"
        fill="var(--accent-sage)"
      />
      <path
        d="M14 5.5L16.1 11.9L22.5 14L16.1 16.1L14 22.5L11.9 16.1L5.5 14L11.9 11.9L14 5.5Z"
        fill="var(--accent-primary)"
      />
      <circle cx="14" cy="14" r="2" fill="var(--surface-card)" />
    </svg>
  );
}

export default function Navbar() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const childMode = useSelector((state) => state.ui.childMode);
  const theme = useSelector((state) => state.ui.theme);
  const user = useSelector((state) => state.auth.user);

  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [exitStep, setExitStep] = useState(1);

  const handleToggleMode = () => {
    if (!childMode) {
      dispatch(setChildMode(true));
    } else {
      setExitStep(1);
      setExitModalOpen(true);
    }
  };

  const confirmExitChildMode = () => {
    dispatch(setChildMode(false));
    setExitModalOpen(false);
    setExitStep(1);
  };

  const handleLogout = () => {
    dispatch(logout());
    navigate('/');
  };

  const navLinks = [
    { to: '/screener', label: 'Screener', icon: ClipboardList },
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/therapy', label: 'Activities', icon: Sparkles },
    { to: '/resources', label: 'Resources', icon: BookOpen },
  ];

  return (
    <>
      <header
        className="sticky top-0 z-40 border-b"
        style={{
          backgroundColor: 'var(--surface-card)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link
            to="/"
            className="flex items-center gap-2.5 group"
            style={{ color: 'var(--text-heading)' }}
          >
            <AstraLogoMark />
            <div className="flex items-baseline gap-1.5">
              <span
                className="text-base font-bold tracking-[0.16em]"
                style={{ fontFamily: 'var(--font-heading)', color: 'var(--text-heading)' }}
              >
                ASTRA
              </span>
              {!childMode && (
                <span
                  className="hidden sm:inline text-[11px] font-medium tracking-wide"
                  style={{ color: 'var(--text-body)' }}
                >
                  Care
                </span>
              )}
            </div>
          </Link>

          {!childMode && (
            <nav className="hidden md:flex items-center gap-1">
              {navLinks.map(({ to, label, icon: Icon }) => {
                const active = location.pathname === to || (to !== '/' && location.pathname.startsWith(to));
                return (
                  <Link
                    key={to}
                    to={to}
                    className="px-3 py-2 rounded-lg text-sm font-medium flex items-center gap-1.5"
                    style={{
                      backgroundColor: active ? 'var(--accent-sage)' : 'transparent',
                      color: active ? 'var(--accent-primary)' : 'var(--text-body)',
                    }}
                  >
                    <Icon className="w-4 h-4" />
                    {label}
                  </Link>
                );
              })}
            </nav>
          )}

          <div className="flex items-center gap-2.5">
            {!childMode && (
              <button
                type="button"
                onClick={() => dispatch(toggleTheme())}
                aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
                className="p-2 rounded-lg border cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-primary)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-heading)',
                }}
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            )}

            <button
              type="button"
              onClick={handleToggleMode}
              className="px-4 py-2 rounded-lg text-sm font-medium border flex items-center gap-2 cursor-pointer"
              style={{
                backgroundColor: childMode ? 'var(--accent-primary)' : 'var(--bg-secondary)',
                color: childMode ? '#FFFFFF' : 'var(--text-heading)',
                borderColor: childMode ? 'var(--accent-primary)' : 'var(--border-subtle)',
              }}
            >
              <HeartHandshake className="w-4 h-4" />
              {childMode ? 'Switch to Caregiver View' : 'Child Mode'}
            </button>

            {!childMode && (
              user ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="px-3 py-2 rounded-lg text-sm font-medium border flex items-center gap-1.5 cursor-pointer"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-body)',
                    backgroundColor: 'var(--surface-card)',
                  }}
                >
                  <LogOut className="w-4 h-4" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              ) : (
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-lg text-sm font-medium text-white"
                  style={{ backgroundColor: 'var(--accent-primary)' }}
                >
                  Caregiver Login
                </Link>
              )
            )}
          </div>
        </div>
      </header>

      {exitModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <div
            className="max-w-md w-full rounded-xl border p-6"
            style={{
              backgroundColor: 'var(--surface-card)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center gap-2.5 mb-3">
              <ShieldCheck className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
              <h2 className="text-lg font-semibold">
                {exitStep === 1 ? 'Leave Child Mode?' : 'Confirm Caregiver Switch'}
              </h2>
            </div>

            {exitStep === 1 ? (
              <>
                <p className="mb-6" style={{ color: 'var(--text-body)' }}>
                  Child Mode keeps the screen calm and simple. Are you a caregiver ready to return to the full view?
                </p>
                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={() => setExitModalOpen(false)}
                    className="flex-1 px-4 py-3 rounded-lg border font-medium cursor-pointer"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: 'var(--bg-primary)',
                      color: 'var(--text-heading)',
                    }}
                  >
                    Stay in Child Mode
                  </button>
                  <button
                    type="button"
                    onClick={() => setExitStep(2)}
                    className="flex-1 px-4 py-3 rounded-lg font-medium text-white cursor-pointer"
                    style={{ backgroundColor: 'var(--accent-primary)' }}
                  >
                    Continue
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="mb-6" style={{ color: 'var(--text-body)' }}>
                  Step 2 of 2: Select &ldquo;Return to Caregiver View&rdquo; below to restore the full dashboard and navigation.
                </p>
                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={() => setExitModalOpen(false)}
                    className="flex-1 px-4 py-3 rounded-lg border font-medium cursor-pointer"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: 'var(--bg-primary)',
                      color: 'var(--text-heading)',
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={confirmExitChildMode}
                    className="flex-1 px-4 py-3 rounded-lg font-medium text-white cursor-pointer"
                    style={{ backgroundColor: 'var(--accent-primary)' }}
                  >
                    Return to Caregiver View
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

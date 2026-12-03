import { Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ScreenerPage from './pages/ScreenerPage';

function StagePlaceholder({ title }) {
  return (
    <main className="max-w-3xl mx-auto px-4 py-12">
      <div
        className="rounded-xl border p-8 space-y-2"
        style={{
          backgroundColor: 'var(--surface-card)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="text-sm" style={{ color: 'var(--text-body)' }}>
          This view will be implemented in Stages 4–5.
        </p>
      </div>
    </main>
  );
}

export default function App() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/screener" element={<ScreenerPage />} />
        <Route path="/dashboard" element={<StagePlaceholder title="Caregiver Dashboard (Stage 4)" />} />
        <Route path="/therapy" element={<StagePlaceholder title="Therapy Modules Hub (Stage 5)" />} />
        <Route path="/therapy/emotion-mirror" element={<StagePlaceholder title="Emotion Mirror (Stage 5)" />} />
        <Route path="/therapy/magic-canvas" element={<StagePlaceholder title="Magic Canvas (Stage 5)" />} />
        <Route path="/therapy/magic-drum" element={<StagePlaceholder title="Magic Drum (Stage 5)" />} />
        <Route path="/resources" element={<StagePlaceholder title="Resource Hub (Stage 5)" />} />
      </Routes>
    </div>
  );
}

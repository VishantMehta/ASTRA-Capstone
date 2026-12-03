import { Routes, Route } from 'react-router-dom';

function Placeholder({ title }) {
  return (
    <div className="min-h-screen flex items-center justify-center p-8">
      <div
        className="max-w-xl w-full p-8 rounded-xl border"
        style={{
          backgroundColor: 'var(--surface-card)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <h1 className="text-2xl font-semibold mb-2">{title}</h1>
        <p className="text-sm">
          ASTRA Stage 1 foundation is ready. Full pages will be implemented in Stages 3–5.
        </p>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Placeholder title="ASTRA — Landing Page" />} />
      <Route path="/screener" element={<Placeholder title="Preliminary Screener" />} />
      <Route path="/dashboard" element={<Placeholder title="Caregiver Dashboard" />} />
    </Routes>
  );
}

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { setCredentials } from '../store/authSlice';
import { apiRequest } from '../utils/api';

export default function LoginPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      dispatch(setCredentials(data));
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = () => {
    setEmail('caregiver@astra.demo');
    setPassword('Password123!');
  };

  return (
    <main className="max-w-md mx-auto px-4 py-14">
      <div
        className="rounded-xl border p-8 space-y-6"
        style={{
          backgroundColor: 'var(--surface-card)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold">Caregiver Sign In</h1>
          <p className="text-sm" style={{ color: 'var(--text-body)' }}>
            Access your dashboard, daily recommendations, and saved screening history.
          </p>
        </div>

        {error && (
          <div
            className="p-3 rounded-lg text-sm border"
            style={{
              backgroundColor: 'var(--bg-alert)',
              borderColor: 'var(--accent-secondary)',
              color: 'var(--text-alert)',
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-sm font-medium" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="caregiver@example.com"
              className="w-full px-3.5 py-2.5 rounded-lg border text-sm"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-primary)',
                color: 'var(--text-heading)',
              }}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium" htmlFor="password">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full px-3.5 py-2.5 rounded-lg border text-sm"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-primary)',
                color: 'var(--text-heading)',
              }}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg text-white font-medium text-sm cursor-pointer disabled:opacity-60"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <button
          type="button"
          onClick={fillDemo}
          className="w-full py-2.5 rounded-lg border text-sm font-medium cursor-pointer"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-secondary)',
            color: 'var(--text-heading)',
          }}
        >
          Use Demo Caregiver Account
        </button>

        <p className="text-sm text-center" style={{ color: 'var(--text-body)' }}>
          New to ASTRA?{' '}
          <Link to="/register" className="font-medium underline" style={{ color: 'var(--accent-primary)' }}>
            Create an account
          </Link>
        </p>
      </div>
    </main>
  );
}

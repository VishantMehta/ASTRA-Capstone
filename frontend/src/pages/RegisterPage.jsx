import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { setCredentials } from '../store/authSlice';
import { apiRequest } from '../utils/api';

export default function RegisterPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    childName: '',
    childAge: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest('/auth/register', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      dispatch(setCredentials(data));
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="max-w-md mx-auto px-4 py-12">
      <div
        className="rounded-xl border p-8 space-y-6"
        style={{
          backgroundColor: 'var(--surface-card)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold">Create Caregiver Account</h1>
          <p className="text-sm" style={{ color: 'var(--text-body)' }}>
            Save screening results and track daily practice sessions.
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
            <label className="block text-sm font-medium" htmlFor="name">
              Caregiver Name
            </label>
            <input
              id="name"
              name="name"
              required
              value={form.name}
              onChange={handleChange}
              placeholder="Priya Sharma"
              className="w-full px-3.5 py-2.5 rounded-lg border text-sm"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-primary)',
                color: 'var(--text-heading)',
              }}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              value={form.email}
              onChange={handleChange}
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
              name="password"
              type="password"
              minLength={6}
              required
              value={form.password}
              onChange={handleChange}
              placeholder="Minimum 6 characters"
              className="w-full px-3.5 py-2.5 rounded-lg border text-sm"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-primary)',
                color: 'var(--text-heading)',
              }}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium" htmlFor="childName">
                Child&apos;s First Name
              </label>
              <input
                id="childName"
                name="childName"
                value={form.childName}
                onChange={handleChange}
                placeholder="Optional"
                className="w-full px-3.5 py-2.5 rounded-lg border text-sm"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-primary)',
                  color: 'var(--text-heading)',
                }}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium" htmlFor="childAge">
                Child&apos;s Age (1–19)
              </label>
              <input
                id="childAge"
                name="childAge"
                type="number"
                min={1}
                max={19}
                value={form.childAge}
                onChange={handleChange}
                placeholder="e.g. 6"
                className="w-full px-3.5 py-2.5 rounded-lg border text-sm"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-primary)',
                  color: 'var(--text-heading)',
                }}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg text-white font-medium text-sm cursor-pointer disabled:opacity-60"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            {loading ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p className="text-sm text-center" style={{ color: 'var(--text-body)' }}>
          Already have an account?{' '}
          <Link to="/login" className="font-medium underline" style={{ color: 'var(--accent-primary)' }}>
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}

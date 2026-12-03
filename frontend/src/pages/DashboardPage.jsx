import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  Flame,
  CheckCircle2,
  Target,
  Play,
  ArrowRight,
  ClipboardList,
} from 'lucide-react';
import { apiRequest } from '../utils/api';
import { setChildMode } from '../store/uiSlice';

const MODULE_LABELS = {
  'emotion-mirror': 'Emotion Mirror',
  'magic-canvas': 'Magic Canvas',
  'magic-drum': 'Magic Drum',
};

export default function DashboardPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const token = useSelector((state) => state.auth.token);
  const user = useSelector((state) => state.auth.user);
  const childMode = useSelector((state) => state.ui.childMode);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [moduleFilter, setModuleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }

    let active = true;
    apiRequest('/dashboard')
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const filteredSessions = useMemo(() => {
    const list = data?.recentSessions || [];
    return list.filter((s) => {
      if (moduleFilter !== 'all' && s.module !== moduleFilter) return false;
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      return true;
    });
  }, [data, moduleFilter, statusFilter]);

  const topRecommendation = data?.recommendations?.[0] || {
    id: 'emotion-mirror',
    title: 'Emotion Mirror',
    route: '/therapy/emotion-mirror',
    reason: 'Recommended for today',
  };

  const handleLaunchChildMode = () => {
    dispatch(setChildMode(true));
    navigate(topRecommendation.route || '/therapy/emotion-mirror');
  };

  if (!token) {
    return (
      <main className="max-w-xl mx-auto px-4 py-14">
        <div
          className="rounded-xl border p-8 space-y-4 text-center"
          style={{
            backgroundColor: 'var(--surface-card)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <h1 className="text-2xl font-semibold">Caregiver Dashboard</h1>
          <p className="text-sm" style={{ color: 'var(--text-body)' }}>
            Sign in to view your personalized learning plan, day-by-day charts, and session history.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link
              to="/login"
              className="px-5 py-2.5 rounded-lg text-white text-sm font-medium"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              Caregiver Login
            </Link>
            <Link
              to="/screener"
              className="px-5 py-2.5 rounded-lg border text-sm font-medium"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-primary)',
                color: 'var(--text-heading)',
              }}
            >
              Take Screener
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (childMode) {
    return (
      <main className="max-w-xl mx-auto px-4 py-12">
        <section
          className="rounded-xl border p-8 text-center space-y-6"
          style={{
            backgroundColor: 'var(--surface-card)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <h1 className="text-3xl font-semibold">Today&apos;s Activity</h1>
          <p>Start with {topRecommendation.title}.</p>
          <Link
            to={topRecommendation.route}
            role="button"
            className="w-full px-6 py-4 rounded-xl text-white font-medium flex items-center justify-center gap-3"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            <Play className="w-5 h-5" />
            <span>Open {topRecommendation.title}</span>
          </Link>
        </section>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <p className="text-sm" style={{ color: 'var(--text-body)' }}>Loading dashboard...</p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <div
          className="rounded-xl border p-6 text-sm"
          style={{
            backgroundColor: 'var(--bg-alert)',
            borderColor: 'var(--accent-secondary)',
            color: 'var(--text-alert)',
          }}
        >
          {error}
        </div>
      </main>
    );
  }

  const analytics = data?.analytics || { streak: 0, totalCompleted: 0, avgAccuracy: 0, dailySeries: [] };
  const latestScreening = data?.latestScreening;

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      {/* Header & Quick Launch */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-semibold">
            Welcome back{user?.name ? `, ${user.name}` : ''}
          </h1>
          <p className="text-sm" style={{ color: 'var(--text-body)' }}>
            {user?.childProfile?.name
              ? `Daily plan and progress for ${user.childProfile.name}.`
              : 'Personalized daily plan, progress trends, and session logs.'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleLaunchChildMode}
          className="px-5 py-3 rounded-lg text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer self-start md:self-auto"
          style={{ backgroundColor: 'var(--accent-primary)' }}
        >
          <Play className="w-4 h-4" />
          <span>Launch Today&apos;s Activity in Child Mode</span>
        </button>
      </section>

      {/* Top Asymmetric Bento Row: KPIs + Latest Screening */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div
            className="rounded-xl border p-5 space-y-2"
            style={{ backgroundColor: 'var(--surface-card)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--text-body)' }}>
                Active Streak
              </span>
              <Flame className="w-4 h-4" style={{ color: 'var(--accent-secondary)' }} />
            </div>
            <p className="text-3xl font-semibold">{analytics.streak} days</p>
          </div>

          <div
            className="rounded-xl border p-5 space-y-2"
            style={{ backgroundColor: 'var(--surface-card)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--text-body)' }}>
                Completed
              </span>
              <CheckCircle2 className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
            </div>
            <p className="text-3xl font-semibold">{analytics.totalCompleted}</p>
          </div>

          <div
            className="rounded-xl border p-5 space-y-2"
            style={{ backgroundColor: 'var(--surface-card)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--text-body)' }}>
                Avg Accuracy
              </span>
              <Target className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
            </div>
            <p className="text-3xl font-semibold">{analytics.avgAccuracy}%</p>
          </div>
        </div>

        <div
          className="lg:col-span-4 rounded-xl border p-5 flex flex-col justify-between gap-3"
          style={{ backgroundColor: 'var(--surface-card)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--text-body)' }}>
              Latest Screener
            </span>
            <ClipboardList className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
          </div>
          {latestScreening ? (
            <div>
              <p className="text-lg font-semibold">{latestScreening.riskLevel}</p>
              <p className="text-xs" style={{ color: 'var(--text-body)' }}>
                Q-CHAT-10: {latestScreening.qchatScore} / 10
              </p>
            </div>
          ) : (
            <p className="text-sm" style={{ color: 'var(--text-body)' }}>
              No screening saved yet.
            </p>
          )}
          <Link
            to="/screener"
            className="text-xs font-medium inline-flex items-center gap-1"
            style={{ color: 'var(--accent-primary)' }}
          >
            <span>{latestScreening ? 'Retake Screener' : 'Start Screener'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>

      {/* Personalized Learning Engine */}
      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold">Personalized Learning Plan</h2>
          <p className="text-sm" style={{ color: 'var(--text-body)' }}>
            Ordered by your latest screening result and recent session accuracy.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(data?.recommendations || []).map((rec, idx) => (
            <div
              key={rec.id}
              className="rounded-xl border p-5 flex flex-col justify-between gap-4"
              style={{
                backgroundColor: idx === 0 ? 'var(--accent-sage)' : 'var(--surface-card)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--accent-primary)' }}>
                    {idx === 0 ? 'Priority Today' : `Option ${idx + 1}`}
                  </span>
                  {rec.recentScore !== null && (
                    <span className="text-xs font-medium" style={{ color: 'var(--text-body)' }}>
                      Last: {rec.recentScore}%
                    </span>
                  )}
                </div>
                <h3 className="text-lg font-semibold">{rec.title}</h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-body)' }}>
                  {rec.reason}
                </p>
              </div>
              <Link
                to={rec.route}
                className="text-sm font-medium inline-flex items-center gap-1"
                style={{ color: 'var(--accent-primary)' }}
              >
                <span>Open {rec.title}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Recharts Day-by-Day Analytics */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div
          className="rounded-xl border p-6 space-y-4"
          style={{ backgroundColor: 'var(--surface-card)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">Day-by-Day Accuracy &amp; Duration</h2>
            <p className="text-xs" style={{ color: 'var(--text-body)' }}>
              Average accuracy (%) and total practice minutes per day.
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics.dailySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-stroke)" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--chart-axis)' }} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--chart-axis)' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--surface-card)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-heading)',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="avgAccuracy"
                  name="Accuracy (%)"
                  stroke="var(--accent-primary)"
                  fill="var(--accent-sage)"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="durationMinutes"
                  name="Duration (min)"
                  stroke="var(--accent-secondary)"
                  fill="var(--bg-alert)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div
          className="rounded-xl border p-6 space-y-4"
          style={{ backgroundColor: 'var(--surface-card)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">Daily Completed vs. Skipped</h2>
            <p className="text-xs" style={{ color: 'var(--text-body)' }}>
              Daily consistency across all therapy modules.
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.dailySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-stroke)" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--chart-axis)' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--chart-axis)' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--surface-card)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-heading)',
                  }}
                />
                <Bar dataKey="completed" name="Completed" fill="var(--accent-primary)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="skipped" name="Skipped" fill="var(--accent-secondary)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Session History Table */}
      <section
        className="rounded-xl border p-6 space-y-4"
        style={{ backgroundColor: 'var(--surface-card)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Session History</h2>
          <div className="flex flex-wrap gap-2">
            <select
              value={moduleFilter}
              onChange={(e) => setModuleFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg border text-xs font-medium"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-primary)' }}
            >
              <option value="all">All Modules</option>
              <option value="emotion-mirror">Emotion Mirror</option>
              <option value="magic-canvas">Magic Canvas</option>
              <option value="magic-drum">Magic Drum</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg border text-xs font-medium"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-primary)' }}
            >
              <option value="all">All Statuses</option>
              <option value="completed">Completed</option>
              <option value="skipped">Skipped</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-body)' }}>
                <th className="py-2.5 pr-4 font-medium">Date</th>
                <th className="py-2.5 pr-4 font-medium">Module</th>
                <th className="py-2.5 pr-4 font-medium">Duration</th>
                <th className="py-2.5 pr-4 font-medium">Accuracy / Score</th>
                <th className="py-2.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredSessions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-sm" style={{ color: 'var(--text-body)' }}>
                    No sessions match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredSessions.map((s) => (
                  <tr key={s._id} className="border-b last:border-b-0" style={{ borderColor: 'var(--border-subtle)' }}>
                    <td className="py-3 pr-4">{new Date(s.createdAt).toLocaleDateString()}</td>
                    <td className="py-3 pr-4 font-medium">{MODULE_LABELS[s.module] || s.module}</td>
                    <td className="py-3 pr-4">{Math.round((s.durationSeconds || 0) / 60)} min</td>
                    <td className="py-3 pr-4">{s.status === 'completed' ? `${s.accuracyScore}%` : '—'}</td>
                    <td className="py-3">
                      <span
                        className="px-2.5 py-1 rounded-md text-xs font-medium"
                        style={{
                          backgroundColor: s.status === 'completed' ? 'var(--accent-sage)' : 'var(--bg-alert)',
                          color: s.status === 'completed' ? 'var(--accent-primary)' : 'var(--text-alert)',
                        }}
                      >
                        {s.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}

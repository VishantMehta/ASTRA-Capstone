import { useEffect, useState } from 'react';
import { MapPin, Phone, Mail, Globe, Search } from 'lucide-react';
import { apiRequest } from '../utils/api';

const CITIES = ['All', 'New Delhi', 'Mumbai', 'Bengaluru', 'Hyderabad', 'Chennai'];
const TYPES = [
  'All',
  'NGO',
  'Child Psychologist',
  'Speech Therapist',
  'Occupational Therapist',
  'Support Center',
];

export default function ResourcesPage() {
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [city, setCity] = useState('All');
  const [type, setType] = useState('All');
  const [q, setQ] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (city !== 'All') params.set('city', city);
    if (type !== 'All') params.set('type', type);
    if (q.trim()) params.set('q', q.trim());

    apiRequest(`/resources?${params.toString()}`)
      .then((data) => {
        if (active) setResources(data);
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
  }, [city, type, q]);

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-semibold">Caregiver Resource Hub</h1>
        <p className="text-sm" style={{ color: 'var(--text-body)' }}>
          Search verified NGOs, child psychologists, speech therapists, and occupational therapy centers.
        </p>
      </div>

      {/* Filters */}
      <section
        className="rounded-xl border p-4 grid grid-cols-1 md:grid-cols-12 gap-3"
        style={{ backgroundColor: 'var(--surface-card)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="md:col-span-6 relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-body)' }} />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by organization, city, or description..."
            className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border text-sm"
            style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-primary)' }}
          />
        </div>

        <div className="md:col-span-3">
          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border text-sm"
            style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-primary)' }}
          >
            {CITIES.map((c) => (
              <option key={c} value={c}>{c === 'All' ? 'All Cities' : c}</option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border text-sm"
            style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-primary)' }}
          >
            {TYPES.map((t) => (
              <option key={t} value={t}>{t === 'All' ? 'All Support Types' : t}</option>
            ))}
          </select>
        </div>
      </section>

      {error && (
        <div
          className="rounded-xl border p-4 text-sm"
          style={{ backgroundColor: 'var(--bg-alert)', borderColor: 'var(--accent-secondary)', color: 'var(--text-alert)' }}
        >
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm" style={{ color: 'var(--text-body)' }}>Loading resources...</p>
      ) : resources.length === 0 ? (
        <div
          className="rounded-xl border p-8 text-center text-sm"
          style={{ backgroundColor: 'var(--surface-card)', borderColor: 'var(--border-subtle)', color: 'var(--text-body)' }}
        >
          No matching resources found. Try clearing one of the filters.
        </div>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {resources.map((item) => (
            <article
              key={item._id}
              className="rounded-xl border p-6 flex flex-col justify-between gap-4"
              style={{ backgroundColor: 'var(--surface-card)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className="text-xs font-medium px-2.5 py-1 rounded-md"
                    style={{ backgroundColor: 'var(--accent-sage)', color: 'var(--accent-primary)' }}
                  >
                    {item.organizationType}
                  </span>
                  <span className="text-xs font-medium" style={{ color: 'var(--text-body)' }}>
                    {item.supportMode}
                  </span>
                </div>

                <h2 className="text-lg font-semibold">{item.name}</h2>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-body)' }}>
                  {item.description}
                </p>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {(item.specialties || []).map((spec) => (
                    <span
                      key={spec}
                      className="text-xs px-2 py-0.5 rounded border"
                      style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-primary)' }}
                    >
                      {spec}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t space-y-1.5 text-xs" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-body)' }}>
                <p className="flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.city}, {item.state}</span>
                </p>
                {item.phone && (
                  <p className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.phone}</span>
                  </p>
                )}
                {item.email && (
                  <p className="flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.email}</span>
                  </p>
                )}
                {item.website && (
                  <p className="flex items-center gap-2">
                    <Globe className="w-3.5 h-3.5 shrink-0" />
                    <a
                      href={item.website}
                      target="_blank"
                      rel="noreferrer"
                      className="underline"
                      style={{ color: 'var(--accent-primary)' }}
                    >
                      Visit Website
                    </a>
                  </p>
                )}
              </div>
            </article>
          ))}
        </section>
      )}
    </main>
  );
}

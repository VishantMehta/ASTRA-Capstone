import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, Info } from 'lucide-react';
import { apiRequest } from '../utils/api';

const QCHAT_QUESTIONS = [
  { key: 'A1', text: 'Does the child look at you when you call their name?' },
  { key: 'A2', text: 'How easy is it for you to get eye contact with the child?' },
  { key: 'A3', text: 'Does the child point to indicate that they want something (for example, a toy out of reach)?' },
  { key: 'A4', text: 'Does the child point to share interest with you (for example, pointing at an interesting sight)?' },
  { key: 'A5', text: 'Does the child pretend (for example, care for dolls, talk on a toy phone)?' },
  { key: 'A6', text: 'Does the child follow where you are looking?' },
  { key: 'A7', text: 'If you or someone in the family is visibly upset, does the child show signs of wanting to comfort them?' },
  { key: 'A8', text: 'Would you describe the child’s first words or communication as typical for their age?' },
  { key: 'A9', text: 'Does the child use simple gestures (for example, waving goodbye)?' },
  { key: 'A10', text: 'Does the child stare at nothing with no apparent purpose?' },
];

export default function ScreenerPage() {
  const [step, setStep] = useState(0); // 0..9 = questions, 10 = profile, 11 = result
  const [answers, setAnswers] = useState({
    A1: 0, A2: 0, A3: 0, A4: 0, A5: 0,
    A6: 0, A7: 0, A8: 0, A9: 0, A10: 0,
  });
  const [age, setAge] = useState(5);
  const [sex, setSex] = useState('m');
  const [jaundice, setJaundice] = useState(false);
  const [familyAsd, setFamilyAsd] = useState(false);

  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleAnswer = (key, value) => {
    setAnswers((prev) => ({ ...prev, [key]: value }));
    if (step < QCHAT_QUESTIONS.length) {
      setStep((s) => s + 1);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await apiRequest('/ml/screener', {
        method: 'POST',
        body: JSON.stringify({
          answers,
          age: Number(age),
          sex,
          jaundice,
          familyAsd,
        }),
      });
      setResult(data);
      setStep(11);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const progressPercent = step <= 10 ? Math.round(((step + 1) / 11) * 100) : 100;

  return (
    <main className="max-w-2xl mx-auto px-4 py-10 space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-semibold">Preliminary Behavioral Screener</h1>
        <p className="text-sm" style={{ color: 'var(--text-body)' }}>
          Answer 10 behavioral questions and basic background details to see a preliminary risk level.
        </p>
      </div>

      {/* Non-diagnostic notice */}
      <div
        className="rounded-xl border p-4 flex items-start gap-3"
        style={{
          backgroundColor: 'var(--bg-secondary)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <Info className="w-5 h-5 mt-0.5 shrink-0" style={{ color: 'var(--accent-secondary)' }} />
        <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-body)' }}>
          This Q-CHAT-10 screener is a preliminary check, not a clinical diagnosis. Share any concerns with a qualified healthcare professional.
        </p>
      </div>

      {step < 11 && (
        <div className="space-y-2">
          <div className="flex justify-between text-xs font-medium" style={{ color: 'var(--text-body)' }}>
            <span>{step < 10 ? `Question ${step + 1} of 10` : 'Child Profile Details'}</span>
            <span>{progressPercent}%</span>
          </div>
          <div className="w-full h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-secondary)' }}>
            <div
              className="h-full"
              style={{
                width: `${progressPercent}%`,
                backgroundColor: 'var(--accent-primary)',
              }}
            />
          </div>
        </div>
      )}

      {error && (
        <div
          className="p-3 rounded-lg text-sm border flex items-center gap-2"
          style={{
            backgroundColor: 'var(--bg-alert)',
            borderColor: 'var(--accent-secondary)',
            color: 'var(--text-alert)',
          }}
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {step < 10 && (
        <section
          className="rounded-xl border p-6 sm:p-8 space-y-6"
          style={{
            backgroundColor: 'var(--surface-card)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--accent-primary)' }}>
            {QCHAT_QUESTIONS[step].key}
          </p>
          <h2 className="text-xl font-semibold leading-snug">{QCHAT_QUESTIONS[step].text}</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              onClick={() => handleAnswer(QCHAT_QUESTIONS[step].key, 0)}
              className="px-5 py-4 rounded-xl border text-left font-medium cursor-pointer"
              style={{
                borderColor: answers[QCHAT_QUESTIONS[step].key] === 0 ? 'var(--accent-primary)' : 'var(--border-subtle)',
                backgroundColor: 'var(--bg-primary)',
                color: 'var(--text-heading)',
              }}
            >
              Often / Typical (0)
            </button>

            <button
              type="button"
              onClick={() => handleAnswer(QCHAT_QUESTIONS[step].key, 1)}
              className="px-5 py-4 rounded-xl border text-left font-medium cursor-pointer"
              style={{
                borderColor: answers[QCHAT_QUESTIONS[step].key] === 1 ? 'var(--accent-primary)' : 'var(--border-subtle)',
                backgroundColor: 'var(--bg-primary)',
                color: 'var(--text-heading)',
              }}
            >
              Rarely / Needs Support (1)
            </button>
          </div>

          <div className="flex justify-between pt-4 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <button
              type="button"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="px-4 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              style={{ color: 'var(--text-body)' }}
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              onClick={() => setStep((s) => s + 1)}
              className="px-4 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
              style={{ color: 'var(--accent-primary)' }}
            >
              <span>Next</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {step === 10 && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border p-6 sm:p-8 space-y-5"
          style={{
            backgroundColor: 'var(--surface-card)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <h2 className="text-xl font-semibold">Background Information</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium" htmlFor="age">
                Child&apos;s Age (1–19 years)
              </label>
              <input
                id="age"
                type="number"
                min={1}
                max={19}
                required
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border text-sm"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-primary)',
                  color: 'var(--text-heading)',
                }}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium" htmlFor="sex">
                Sex
              </label>
              <select
                id="sex"
                value={sex}
                onChange={(e) => setSex(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border text-sm"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-primary)',
                  color: 'var(--text-heading)',
                }}
              >
                <option value="m">Male</option>
                <option value="f">Female</option>
              </select>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <label className="flex items-center gap-3 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={jaundice}
                onChange={(e) => setJaundice(e.target.checked)}
                className="w-4 h-4"
              />
              <span>History of neonatal jaundice</span>
            </label>

            <label className="flex items-center gap-3 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={familyAsd}
                onChange={(e) => setFamilyAsd(e.target.checked)}
                className="w-4 h-4"
              />
              <span>Immediate family member with autism spectrum condition</span>
            </label>
          </div>

          <div className="flex justify-between pt-4 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <button
              type="button"
              onClick={() => setStep(9)}
              className="px-4 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
              style={{ color: 'var(--text-body)' }}
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 rounded-lg text-white text-sm font-medium cursor-pointer disabled:opacity-60"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              {submitting ? 'Evaluating...' : 'See Preliminary Result'}
            </button>
          </div>
        </form>
      )}

      {step === 11 && result && (
        <section
          className="rounded-xl border p-6 sm:p-8 space-y-6"
          style={{
            backgroundColor: 'var(--surface-card)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-6 h-6" style={{ color: 'var(--accent-primary)' }} />
              <div>
                <p className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--text-body)' }}>
                  Preliminary Screener Summary
                </p>
                <h2 className="text-2xl font-semibold">{result.riskLevel}</h2>
              </div>
            </div>
            <span
              className="text-xs font-medium px-2.5 py-1 rounded-md border"
              style={{
                backgroundColor: 'var(--bg-primary)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-body)',
              }}
            >
              {result.source === 'python-ml' ? 'ML Model' : 'Fallback'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 rounded-lg border" style={{ backgroundColor: 'var(--bg-primary)', borderColor: 'var(--border-subtle)' }}>
              <p className="text-xs" style={{ color: 'var(--text-body)' }}>Q-CHAT-10 Score</p>
              <p className="text-2xl font-semibold">{result.qchatScore} / 10</p>
            </div>
            <div className="p-4 rounded-lg border" style={{ backgroundColor: 'var(--bg-primary)', borderColor: 'var(--border-subtle)' }}>
              <p className="text-xs" style={{ color: 'var(--text-body)' }}>Model Confidence</p>
              <p className="text-2xl font-semibold">{Math.round((result.probability || 0) * 100)}%</p>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold">Suggested Practice Modules</h3>
            <div className="flex flex-wrap gap-2">
              {(result.recommendedModules || []).map((mod) => (
                <span
                  key={mod}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium border"
                  style={{
                    backgroundColor: 'var(--accent-sage)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--accent-primary)',
                  }}
                >
                  {mod}
                </span>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              to="/dashboard"
              className="px-6 py-3 rounded-lg text-white text-sm font-medium inline-flex items-center gap-2"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              <span>Go to Caregiver Dashboard</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <button
              type="button"
              onClick={() => {
                setResult(null);
                setStep(0);
              }}
              className="px-5 py-3 rounded-lg border text-sm font-medium cursor-pointer"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-primary)',
                color: 'var(--text-heading)',
              }}
            >
              Retake Screener
            </button>
          </div>
        </section>
      )}
    </main>
  );
}

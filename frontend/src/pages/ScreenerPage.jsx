import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, Info } from 'lucide-react';
import { apiRequest } from '../utils/api';

// AQ-10 wording, verbatim from ml-service/Screening/app.py.
const GROUPS = {
  child: {
    label: 'Child',
    ages: [4, 11],
    questions: [
      'S/he often notices small sounds when others do not',
      'S/he usually concentrates more on the whole picture, rather than the small details',
      'In a social group, s/he can easily keep track of several different people’s conversations',
      'S/he finds it easy to go back and forth between different activities',
      'S/he doesn’t know how to keep a conversation going with his/her peers',
      'S/he is good at social chit-chat',
      'When s/he is read a story, s/he finds it difficult to work out the character’s intentions or feelings',
      'When s/he was in preschool, s/he used to enjoy playing games involving pretending with other children',
      'S/he finds it easy to work out what someone is thinking or feeling just by looking at their face',
      'S/he finds it hard to make new friends',
    ],
  },
  adolescent: {
    label: 'Adolescent',
    ages: [12, 16],
    questions: [
      'S/he notices patterns in things all the time',
      'S/he usually concentrates more on the whole picture, rather than the small details',
      'In a social group, s/he can easily keep track of several different people’s conversations',
      'If there is an interruption, s/he can switch back to what s/he was doing very quickly',
      'S/he frequently finds that s/he doesn’t know how to keep a conversation going',
      'S/he is good at social chit-chat',
      'When s/he was younger, s/he used to enjoy playing games involving pretending with other children',
      'S/he finds it difficult to imagine what it would be like to be someone else',
      'S/he finds social situations easy',
      'S/he finds it hard to make new friends',
    ],
  },
};

const CHOICES = ['Yes', 'No']; // sent as 0 / 1
const BLANK = { group: null, age: '', sex: '', jaundice: '', familyAsd: '' };

const card = { backgroundColor: 'var(--surface-card)', borderColor: 'var(--border-subtle)' };
const field = { backgroundColor: 'var(--bg-primary)', borderColor: 'var(--border-subtle)', color: 'var(--text-heading)' };
const primary = { backgroundColor: 'var(--accent-primary)' };

export default function ScreenerPage() {
  const [stage, setStage] = useState('group'); // group | details | questions | result
  const [form, setForm] = useState(BLANK);
  const [answers, setAnswers] = useState(Array(10).fill(null));
  const [step, setStep] = useState(0);
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const group = GROUPS[form.group];
  const answered = answers.filter((a) => a !== null).length;
  const positive = result?.outcome === 'Positive';

  const restart = () => {
    setStage('group');
    setForm(BLANK);
    setAnswers(Array(10).fill(null));
    setStep(0);
    setResult(null);
    setError('');
  };

  const chooseGroup = (key) => {
    setForm({ ...BLANK, group: key });
    setAnswers(Array(10).fill(null));
    setStep(0);
    setStage('details');
  };

  const update = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const choose = (value) => setAnswers((prev) => prev.map((a, i) => (i === step ? value : a)));

  const submit = async () => {
    setError('');
    setSubmitting(true);
    try {
      const data = await apiRequest('/ml/screener', {
        method: 'POST',
        body: JSON.stringify({
          group: form.group,
          answers,
          age: Number(form.age),
          sex: form.sex,
          jaundice: form.jaundice === '1',
          familyAsd: form.familyAsd === '1',
        }),
      });
      setResult(data);
      setStage('result');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const select = (name, label, options) => (
    <label className="block space-y-1.5 text-sm font-medium">
      <span>{label}</span>
      <select name={name} required value={form[name]} onChange={update} className="w-full px-3.5 py-2.5 rounded-lg border text-sm" style={field}>
        <option value="">Select</option>
        {options.map(([value, text]) => (
          <option key={value} value={value}>{text}</option>
        ))}
      </select>
    </label>
  );

  return (
    <main className="max-w-2xl w-full mx-auto px-4 py-10 space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-semibold">Preliminary Behavioral Screener</h1>
        <p className="text-sm" style={{ color: 'var(--text-body)' }}>
          AQ-10 questionnaire for ages 4 to 16, evaluated by a trained model.
        </p>
      </div>

      <div className="rounded-xl border p-4 flex items-start gap-3" style={{ ...card, backgroundColor: 'var(--bg-secondary)' }}>
        <Info className="w-5 h-5 mt-0.5 shrink-0" style={{ color: 'var(--accent-secondary)' }} />
        <p className="text-sm leading-relaxed">This is a screening support tool, not a diagnosis.</p>
      </div>

      {error && (
        <div className="p-3 rounded-lg text-sm border flex items-center gap-2" role="alert" style={{ backgroundColor: 'var(--bg-alert)', color: 'var(--text-alert)', borderColor: 'var(--accent-secondary)' }}>
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {stage === 'group' && (
        <section className="rounded-xl border p-6 space-y-4" style={card}>
          <h2 className="text-xl font-semibold">Choose the age group of the person being screened</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {Object.entries(GROUPS).map(([key, g]) => (
              <button key={key} type="button" onClick={() => chooseGroup(key)} className="p-6 rounded-xl border text-center cursor-pointer" style={field}>
                <span className="block text-4xl" aria-hidden="true">{key === 'child' ? '🧒' : '🧑'}</span>
                <span className="block font-semibold mt-2">{g.label} Screening</span>
                <span className="block text-sm">Ages {g.ages.join('–')}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {stage === 'details' && (
        <form onSubmit={(e) => { e.preventDefault(); setStage('questions'); }} className="rounded-xl border p-6 space-y-4" style={card}>
          <h2 className="text-xl font-semibold">{group.label} screening: a few details first</h2>
          <label className="block space-y-1.5 text-sm font-medium">
            <span>Age ({group.ages.join('–')} years)</span>
            <input name="age" type="number" step="1" min={group.ages[0]} max={group.ages[1]} required value={form.age} onChange={update} className="w-full px-3.5 py-2.5 rounded-lg border text-sm" style={field} />
          </label>
          {select('sex', 'Sex', [['m', 'Male'], ['f', 'Female']])}
          {select('jaundice', 'Born with jaundice?', [['0', 'No'], ['1', 'Yes']])}
          {select('familyAsd', 'Family member with autism?', [['0', 'No'], ['1', 'Yes']])}
          <div className="flex justify-between pt-2">
            <button type="button" onClick={restart} className="px-4 py-2 rounded-lg border text-sm font-medium cursor-pointer" style={field}>Back</button>
            <button type="submit" className="px-6 py-2.5 rounded-lg text-white text-sm font-medium cursor-pointer" style={primary}>Start questions</button>
          </div>
        </form>
      )}

      {stage === 'questions' && (
        <section className="rounded-xl border p-6 sm:p-8 space-y-5" style={card}>
          <div className="flex justify-between text-xs font-medium">
            <span>Question {step + 1} of 10</span>
            <span>{answered} answered</span>
          </div>
          <div className="w-full h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-secondary)' }}>
            <div className="h-full" style={{ ...primary, width: `${answered * 10}%` }} />
          </div>
          <h2 className="text-xl font-semibold leading-snug">{group.questions[step]}</h2>
          <div className="grid grid-cols-2 gap-3">
            {CHOICES.map((label, value) => (
              <button
                key={label}
                type="button"
                aria-pressed={answers[step] === value}
                onClick={() => choose(value)}
                className="px-5 py-4 rounded-xl border-2 font-medium cursor-pointer"
                style={{ ...field, borderColor: answers[step] === value ? 'var(--accent-primary)' : 'var(--border-subtle)', backgroundColor: answers[step] === value ? 'var(--accent-sage)' : 'var(--bg-primary)' }}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex justify-between pt-4 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <button type="button" onClick={() => (step === 0 ? setStage('details') : setStep(step - 1))} className="px-4 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer">
              <ArrowLeft className="w-4 h-4" /> Previous
            </button>
            <button
              type="button"
              disabled={answers[step] === null || submitting}
              onClick={() => (step === 9 ? submit() : setStep(step + 1))}
              className="px-6 py-2.5 rounded-lg text-white text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              style={primary}
            >
              {submitting ? 'Analysing…' : step === 9 ? 'See result' : 'Next'} <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {stage === 'result' && result && (
        <section className="rounded-xl border p-6 sm:p-8 space-y-5" style={card}>
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-6 h-6" style={{ color: 'var(--accent-primary)' }} />
            <div>
              <p className="text-xs font-medium uppercase tracking-wider">ASTRA screening report · {group.label} group</p>
              <h2 className="text-2xl font-semibold">{result.outcome} screening result</h2>
            </div>
          </div>

          {result.showScore ? (
            <div className="p-4 rounded-lg border" style={field}>
              <p className="text-3xl font-semibold">{(result.probability * 100).toFixed(1)} <span className="text-sm">out of 100</span></p>
              <p className="text-sm">
                Screening score: the model&apos;s estimated positive-class probability. It is not the chance of having autism and not a measure of severity.
              </p>
            </div>
          ) : (
            <p className="text-sm">A reliable numerical score is not available for this model.</p>
          )}

          <div className="space-y-1">
            <h3 className="font-semibold">What this means</h3>
            <p className="text-sm">
              {positive
                ? 'The submitted questionnaire responses show a pattern associated with the positive class in the training dataset. Further assessment by a qualified professional may be appropriate.'
                : 'The submitted questionnaire responses were classified into the negative class by the model. This result does not rule out autism or replace a professional assessment.'}
            </p>
          </div>
          <div className="space-y-1">
            <h3 className="font-semibold">Next step</h3>
            <p className="text-sm">
              {positive
                ? 'Consider consulting a qualified healthcare professional for further assessment.'
                : 'If you have concerns about development or behaviour, speak with a qualified healthcare professional.'}
            </p>
          </div>
          <p className="text-xs">This research model was trained on a small dataset and can be wrong.</p>

          <div className="space-y-2">
            <h3 className="font-semibold">Suggested practice activities</h3>
            <div className="flex flex-wrap gap-2">
              {result.recommendedModules.map((mod) => (
                <Link key={mod} to={`/therapy/${mod}`} className="px-3 py-1.5 rounded-lg text-xs font-medium border" style={{ backgroundColor: 'var(--accent-sage)', borderColor: 'var(--border-subtle)', color: 'var(--accent-primary)' }}>
                  {mod.replace('-', ' ')}
                </Link>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link to="/dashboard" className="px-6 py-3 rounded-lg text-white text-sm font-medium" style={primary}>Go to Caregiver Dashboard</Link>
            <button type="button" onClick={() => window.print()} className="px-5 py-3 rounded-lg border text-sm font-medium cursor-pointer" style={field}>Print</button>
            <button type="button" onClick={restart} className="px-5 py-3 rounded-lg border text-sm font-medium cursor-pointer" style={field}>New screening</button>
          </div>
        </section>
      )}
    </main>
  );
}

const view = document.getElementById('view');
const NAMES = { child: 'Child', adolescent: 'Adolescent' };
let state;

function show(html) {
  view.innerHTML = '<section class="card">' + html + '</section>';
  window.scrollTo(0, 0);
}
const on = (sel, fn) => view.querySelectorAll(sel).forEach(el => el.onclick = () => fn(el));

function home() {
  state = null;
  const option = (key, icon) => `<button class="option" data-group="${key}"><i>${icon}</i>
    <strong>${NAMES[key]} Screening</strong><small>Ages ${CONFIG.groups[key].ages.join('–')}</small></button>`;
  show(`<h1>Welcome to ASTRA</h1><p class="muted">Choose the age group of the person being screened.</p>
    <div class="options">${option('child', '🧒')}${option('adolescent', '🧑')}</div>`);
  on('[data-group]', el => {
    state = { group: el.dataset.group, details: {}, answers: Array(10).fill(null), step: 0 };
    details();
  });
}

function details() {
  const [low, high] = CONFIG.groups[state.group].ages;
  const d = state.details;
  const select = (name, label, options) => `<label>${label}<select name="${name}" required>
    <option value="">Select</option>${options.map(([v, t]) =>
      `<option value="${v}" ${d[name] === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
  const yesNo = [[0, 'No'], [1, 'Yes']];
  show(`<p class="tag">${NAMES[state.group]} screening</p><h2>A few details first</h2>
    <form id="form">
      <label>Age (${low}–${high} years)<input name="age" type="number" min="${low}" max="${high}" step="1" required value="${d.age ?? ''}"></label>
      ${select('sex', 'Sex', [[1, 'Male'], [0, 'Female']])}
      ${select('jaundice', 'Born with jaundice?', yesNo)}
      ${select('family', 'Family member with autism?', yesNo)}
      <div class="nav"><button type="button" class="ghost" id="back">Back</button><button class="primary">Start questions</button></div>
    </form>`);
  on('#back', home);
  document.getElementById('form').onsubmit = e => {
    e.preventDefault();
    for (const [k, v] of new FormData(e.target)) d[k] = Number(v);
    question();
  };
}

function question() {
  const { step, answers, group } = state;
  const done = answers.filter(a => a !== null).length;
  show(`<div class="meta"><span class="tag">Question ${step + 1} of 10</span><span class="muted">${done} answered</span></div>
    <div class="progress" role="progressbar" aria-valuenow="${done}" aria-valuemin="0" aria-valuemax="10"><div style="width:${done * 10}%"></div></div>
    <h2 class="question">${CONFIG.groups[group].questions[step]}</h2>
    <div class="choices">${CONFIG.choices.map((c, i) =>
      `<button class="choice ${answers[step] === i ? 'selected' : ''}" aria-pressed="${answers[step] === i}" data-i="${i}">${c}</button>`).join('')}</div>
    <p id="error" class="error"></p>
    <div class="nav"><button class="ghost" id="prev">Previous</button>
      <button class="primary" id="next" ${answers[step] === null ? 'disabled' : ''}>${step === 9 ? 'See result' : 'Next'}</button></div>`);
  on('[data-i]', el => { answers[step] = Number(el.dataset.i); question(); });
  on('#prev', () => { if (step === 0) return details(); state.step--; question(); });
  on('#next', () => { if (step === 9) return submit(); state.step++; question(); });
}

async function submit() {
  const button = document.getElementById('next');
  button.disabled = true;
  button.textContent = 'Analysing…';
  try {
    const response = await fetch('/api/predict', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ group: state.group, ...state.details, answers: state.answers }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    report(result);
  } catch (e) {
    button.disabled = false;
    button.textContent = 'See result';
    document.getElementById('error').textContent = e.message || 'Could not reach the server.';
  }
}

function report(r) {
  const positive = r.predicted_class === 1;
  const score = r.score === null
    ? '<p class="muted">A reliable numerical score is not available for this model.</p>'
    : `<div class="ring" style="--p:${r.score}"><div><strong>${r.score}</strong><small>out of 100</small></div></div>
       <p class="muted">Screening score: the model's estimated positive-class probability (${r.score}%).
       It is not the chance of having autism and not a measure of severity.</p>`;
  show(`<p class="tag">ASTRA screening report</p>
    <h2 class="outcome ${positive ? 'positive' : 'negative'}">${r.outcome} screening result</h2>
    <p>${NAMES[r.group]} group · Predicted class ${r.predicted_class}</p>${score}
    <h3>What this means</h3><p>${positive
      ? 'The submitted questionnaire responses show a pattern associated with the positive class in the training dataset. Further assessment by a qualified professional may be appropriate.'
      : 'The submitted questionnaire responses were classified into the negative class by the model. This result does not rule out autism or replace a professional assessment.'}</p>
    <h3>Next step</h3><p>${positive
      ? 'Consider consulting a qualified healthcare professional for further assessment.'
      : 'If you have concerns about development or behaviour, speak with a qualified healthcare professional.'}</p>
    <p class="note">This research model was trained on a small dataset and can be wrong.</p>
    <div class="nav"><button class="ghost" id="print">Print</button><button class="primary" id="again">New screening</button></div>`);
  on('#print', () => window.print());
  on('#again', home);
}

home();

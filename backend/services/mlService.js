const PYTHON_ML_URL = () => process.env.PYTHON_ML_SERVICE_URL?.replace(/\/$/, '');

async function proxyToPython(endpoint, payload) {
  const baseUrl = PYTHON_ML_URL();
  if (!baseUrl) return null;

  try {
    const res = await fetch(`${baseUrl}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function runScreenerModel(payload) {
  const remote = await proxyToPython('/screener', payload);
  if (remote) return { ...remote, source: 'python-ml' };

  const answers = payload.answers || {};
  const qchatScore = Object.values(answers).reduce((sum, val) => sum + Number(val || 0), 0);

  let riskLevel = 'No Risk';
  let probability = Math.min(0.95, Math.max(0.08, qchatScore / 10));

  if (qchatScore >= 7) {
    riskLevel = 'High Risk';
    probability = Number((0.72 + (qchatScore - 7) * 0.08).toFixed(2));
  } else if (qchatScore >= 4) {
    riskLevel = 'Medium Risk';
    probability = Number((0.42 + (qchatScore - 4) * 0.09).toFixed(2));
  } else {
    riskLevel = 'No Risk';
    probability = Number((0.1 + qchatScore * 0.07).toFixed(2));
  }

  const recommendedModules =
    riskLevel === 'High Risk'
      ? ['emotion-mirror', 'magic-canvas', 'magic-drum']
      : riskLevel === 'Medium Risk'
        ? ['emotion-mirror', 'magic-canvas']
        : ['magic-canvas', 'magic-drum'];

  return {
    qchatScore,
    riskLevel,
    probability: Math.min(0.98, probability),
    recommendedModules,
    source: 'fallback',
  };
}

async function runEmotionMirrorModel(payload) {
  const remote = await proxyToPython('/emotion-mirror', payload);
  if (remote) return { ...remote, source: 'python-ml' };

  const emotions = ['Happy', 'Sad', 'Surprised', 'Neutral'];
  const target = payload.targetEmotion || 'Happy';
  const matchRoll = Math.random();
  const detectedEmotion =
    matchRoll > 0.38 ? target : emotions[Math.floor(Math.random() * emotions.length)];

  return {
    detectedEmotion,
    confidence: Number((0.74 + Math.random() * 0.22).toFixed(2)),
    targetMatched: detectedEmotion.toLowerCase() === target.toLowerCase(),
    timestamp: new Date().toISOString(),
    source: 'fallback',
  };
}

async function runMagicCanvasModel(payload) {
  const remote = await proxyToPython('/magic-canvas', payload);
  if (remote) return { ...remote, source: 'python-ml' };

  const strokesCompleted = Number(payload.strokesCompleted || 0);
  const sessionDuration = Number(payload.sessionDuration || 0);
  const focusScore = Math.min(
    100,
    Math.round(50 + strokesCompleted * 2.5 + Math.min(sessionDuration / 15, 25))
  );

  return {
    strokesCompleted,
    sessionDuration,
    focusScore,
    source: 'fallback',
  };
}

async function runMagicDrumModel(payload) {
  const remote = await proxyToPython('/magic-drum', payload);
  if (remote) return { ...remote, source: 'python-ml' };

  const beatsHit = Number(payload.beatsHit || 0);
  const responseLatency = Number(payload.responseLatency || 320);
  const engagementScore = Math.min(
    100,
    Math.max(40, Math.round(55 + beatsHit * 1.5 - Math.max(0, responseLatency - 300) / 25))
  );

  return {
    beatsHit,
    responseLatency,
    engagementScore,
    source: 'fallback',
  };
}

module.exports = {
  runScreenerModel,
  runEmotionMirrorModel,
  runMagicCanvasModel,
  runMagicDrumModel,
};

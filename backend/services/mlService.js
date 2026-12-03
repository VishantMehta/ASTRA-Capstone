const PYTHON_ML_URL = () =>
  (process.env.PYTHON_ML_SERVICE_URL || 'http://localhost:8000').replace(/\/$/, '');

async function proxyToPython(endpoint, payload) {
  const baseUrl = PYTHON_ML_URL();
  if (!baseUrl) return null;

  try {
    const res = await fetch(`${baseUrl}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function runScreenerModel(payload) {
  const remote = await proxyToPython('/screener', {
    answers: payload.answers,
    age: Number(payload.age),
    sex: payload.sex,
    jaundice: Boolean(payload.jaundice),
    familyAsd: Boolean(payload.familyAsd ?? payload.family),
  });
  if (remote) return { ...remote, source: 'python-ml' };

  const answers = payload.answers || {};
  const values = Array.isArray(answers) ? answers : Object.values(answers);
  const qchatScore = values.reduce((sum, val) => sum + Number(val || 0), 0);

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
  const targetEmotion = payload.targetEmotion || 'Happy';
  const remote = await proxyToPython('/emotion-mirror', {
    image_base64: payload.image_base64 || null,
    targetEmotion,
  });
  if (remote) return { ...remote, source: 'python-ml' };

  const emotions = ['Happy', 'Sad', 'Surprised', 'Neutral'];
  const matchRoll = Math.random();
  const detectedEmotion =
    matchRoll > 0.38 ? targetEmotion : emotions[Math.floor(Math.random() * emotions.length)];

  return {
    detectedEmotion,
    confidence: Number((0.74 + Math.random() * 0.22).toFixed(2)),
    targetMatched: detectedEmotion.toLowerCase() === targetEmotion.toLowerCase(),
    faceDetected: true,
    timestamp: new Date().toISOString(),
    source: 'fallback',
  };
}

async function runMagicCanvasModel(payload) {
  const isLiveFrame = Boolean(payload.image_base64);
  const forwardPayload = isLiveFrame
    ? { image_base64: payload.image_base64 }
    : {
        strokesCompleted: Number(payload.strokesCompleted || 0),
        sessionDuration: Number(payload.sessionDuration || 0),
      };

  const remote = await proxyToPython('/magic-canvas', forwardPayload);
  if (remote) return { ...remote, source: 'python-ml' };

  if (isLiveFrame) {
    return {
      handDetected: false,
      cursorX: 0,
      cursorY: 0,
      isDrawing: false,
      gesture: 'none',
      source: 'fallback',
    };
  }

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
  const isLiveFrame = Boolean(payload.image_base64);
  const forwardPayload = isLiveFrame
    ? { image_base64: payload.image_base64 }
    : {
        beatsHit: Number(payload.beatsHit || 0),
        responseLatency: Number(payload.responseLatency ?? 320),
      };

  const remote = await proxyToPython('/magic-drum', forwardPayload);
  if (remote) return { ...remote, source: 'python-ml' };

  if (isLiveFrame) {
    return {
      handDetected: false,
      hitDrum: null,
      source: 'fallback',
    };
  }

  const beatsHit = Number(payload.beatsHit || 0);
  const responseLatency = Number(payload.responseLatency ?? 320);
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

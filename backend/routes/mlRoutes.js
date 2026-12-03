const express = require('express');
const router = express.Router();
const { optionalAuth } = require('../middleware/authMiddleware');
const ScreeningResult = require('../models/ScreeningResult');
const {
  runScreenerModel,
  runEmotionMirrorModel,
  runMagicCanvasModel,
  runMagicDrumModel,
} = require('../services/mlService');

// POST /api/ml/screener
router.post('/screener', optionalAuth, async (req, res) => {
  try {
    const { answers, age, sex, jaundice, familyAsd } = req.body;
    if (!answers || age === undefined || !sex) {
      return res.status(400).json({ message: 'Missing required screener fields' });
    }

    const prediction = await runScreenerModel({ answers, age, sex, jaundice, familyAsd });

    const saved = await ScreeningResult.create({
      user: req.user ? req.user._id : undefined,
      answers,
      age: Number(age),
      sex,
      jaundice: Boolean(jaundice),
      familyAsd: Boolean(familyAsd),
      qchatScore: prediction.qchatScore,
      riskLevel: prediction.riskLevel,
      probability: prediction.probability,
      recommendedModules: prediction.recommendedModules,
    });

    res.status(201).json({
      id: saved._id,
      qchatScore: saved.qchatScore,
      riskLevel: saved.riskLevel,
      probability: saved.probability,
      recommendedModules: saved.recommendedModules,
      source: prediction.source,
    });
  } catch (err) {
    res.status(500).json({ message: 'Screener evaluation failed', error: err.message });
  }
});

// POST /api/ml/emotion-mirror
router.post('/emotion-mirror', async (req, res) => {
  try {
    const result = await runEmotionMirrorModel(req.body || {});
    res.json(result);
  } catch (err) {
    res.status(500).json({ message: 'Emotion mirror inference failed', error: err.message });
  }
});

// POST /api/ml/magic-canvas
router.post('/magic-canvas', async (req, res) => {
  try {
    const result = await runMagicCanvasModel(req.body || {});
    res.json(result);
  } catch (err) {
    res.status(500).json({ message: 'Magic canvas telemetry failed', error: err.message });
  }
});

// POST /api/ml/magic-drum
router.post('/magic-drum', async (req, res) => {
  try {
    const result = await runMagicDrumModel(req.body || {});
    res.json(result);
  } catch (err) {
    res.status(500).json({ message: 'Magic drum telemetry failed', error: err.message });
  }
});

module.exports = router;

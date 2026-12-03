const express = require('express');
const router = express.Router();
const TherapySession = require('../models/TherapySession');
const { protect } = require('../middleware/authMiddleware');

// POST /api/sessions
router.post('/', protect, async (req, res) => {
  try {
    const { module, status, durationSeconds, accuracyScore, metrics, notes } = req.body;
    if (!module || durationSeconds === undefined) {
      return res.status(400).json({ message: 'Module and durationSeconds are required' });
    }

    const session = await TherapySession.create({
      user: req.user._id,
      module,
      status: status || 'completed',
      durationSeconds: Number(durationSeconds),
      accuracyScore: Number(accuracyScore || 0),
      metrics: metrics || {},
      notes: notes || '',
    });

    res.status(201).json(session);
  } catch (err) {
    res.status(500).json({ message: 'Failed to save therapy session', error: err.message });
  }
});

// GET /api/sessions?module=&status=
router.get('/', protect, async (req, res) => {
  try {
    const { module, status } = req.query;
    const filter = { user: req.user._id };
    if (module && module !== 'all') filter.module = module;
    if (status && status !== 'all') filter.status = status;

    const sessions = await TherapySession.find(filter).sort({ createdAt: -1 }).limit(50);
    res.json(sessions);
  } catch (err) {
    res.status(500).json({ message: 'Failed to load sessions', error: err.message });
  }
});

module.exports = router;

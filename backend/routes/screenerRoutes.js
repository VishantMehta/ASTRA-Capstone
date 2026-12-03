const express = require('express');
const router = express.Router();
const ScreeningResult = require('../models/ScreeningResult');
const { protect } = require('../middleware/authMiddleware');

// GET /api/screener/history
router.get('/history', protect, async (req, res) => {
  try {
    const results = await ScreeningResult.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json(results);
  } catch (err) {
    res.status(500).json({ message: 'Failed to load screening history', error: err.message });
  }
});

// GET /api/screener/latest
router.get('/latest', protect, async (req, res) => {
  try {
    const latest = await ScreeningResult.findOne({ user: req.user._id }).sort({ createdAt: -1 });
    res.json(latest || null);
  } catch (err) {
    res.status(500).json({ message: 'Failed to load latest screening', error: err.message });
  }
});

module.exports = router;

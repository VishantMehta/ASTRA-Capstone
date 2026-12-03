const express = require('express');
const router = express.Router();
const ScreeningResult = require('../models/ScreeningResult');
const TherapySession = require('../models/TherapySession');
const { protect } = require('../middleware/authMiddleware');

const MODULE_META = {
  'emotion-mirror': {
    id: 'emotion-mirror',
    title: 'Emotion Mirror',
    route: '/therapy/emotion-mirror',
    description: 'Practice recognizing and mirroring facial expressions in a calm, guided mirror.',
  },
  'magic-canvas': {
    id: 'magic-canvas',
    title: 'Magic Canvas',
    route: '/therapy/magic-canvas',
    description: 'Build fine motor control and visual focus by tracing shapes or drawing freely.',
  },
  'magic-drum': {
    id: 'magic-drum',
    title: 'Magic Drum',
    route: '/therapy/magic-drum',
    description: 'Explore gentle rhythm and auditory-motor timing with volume-limited drum pads.',
  },
};

function computeDailyAnalytics(sessions) {
  const byDay = new Map();
  for (const s of sessions) {
    const dateKey = new Date(s.createdAt).toISOString().slice(0, 10);
    if (!byDay.has(dateKey)) {
      byDay.set(dateKey, {
        date: dateKey,
        completed: 0,
        skipped: 0,
        totalSeconds: 0,
        accuracySum: 0,
        accuracyCount: 0,
      });
    }
    const entry = byDay.get(dateKey);
    if (s.status === 'completed') {
      entry.completed += 1;
      entry.totalSeconds += s.durationSeconds || 0;
      if (s.accuracyScore > 0) {
        entry.accuracySum += s.accuracyScore;
        entry.accuracyCount += 1;
      }
    } else {
      entry.skipped += 1;
    }
  }

  const dailySeries = Array.from(byDay.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((d) => ({
      date: d.date,
      completed: d.completed,
      skipped: d.skipped,
      durationMinutes: Math.round((d.totalSeconds / 60) * 10) / 10,
      avgAccuracy: d.accuracyCount > 0 ? Math.round(d.accuracySum / d.accuracyCount) : 0,
    }));

  // Compute active streak up to today
  let streak = 0;
  const completedDates = new Set(
    dailySeries.filter((d) => d.completed > 0).map((d) => d.date)
  );
  const cursor = new Date();
  for (let i = 0; i < 60; i += 1) {
    const key = cursor.toISOString().slice(0, 10);
    if (completedDates.has(key)) {
      streak += 1;
    } else if (i > 0) {
      break;
    }
    cursor.setDate(cursor.getDate() - 1);
  }

  return { dailySeries, streak };
}

function buildRecommendations(latestScreening, sessions) {
  const baseOrder = latestScreening?.recommendedModules?.length
    ? latestScreening.recommendedModules
    : ['emotion-mirror', 'magic-canvas', 'magic-drum'];

  const recentByModule = {};
  for (const s of sessions) {
    if (s.status === 'completed' && !recentByModule[s.module]) {
      recentByModule[s.module] = s.accuracyScore || 0;
    }
  }

  // Prioritize modules with lower recent scores or not yet practiced
  const scored = baseOrder.map((mod) => ({
    ...MODULE_META[mod],
    recentScore: recentByModule[mod] ?? null,
    reason:
      recentByModule[mod] == null
        ? 'Recommended for today to establish a baseline'
        : recentByModule[mod] < 75
          ? `Recent score ${recentByModule[mod]}% — good candidate for steady practice`
          : `Recent score ${recentByModule[mod]}% — maintain consistency`,
  }));

  return scored.sort((a, b) => (a.recentScore ?? -1) - (b.recentScore ?? -1));
}

// GET /api/dashboard
router.get('/', protect, async (req, res) => {
  try {
    const [latestScreening, sessions] = await Promise.all([
      ScreeningResult.findOne({ user: req.user._id }).sort({ createdAt: -1 }),
      TherapySession.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(100),
    ]);

    const { dailySeries, streak } = computeDailyAnalytics(sessions);
    const recommendations = buildRecommendations(latestScreening, sessions);

    const completedSessions = sessions.filter((s) => s.status === 'completed');
    const avgAccuracy =
      completedSessions.length > 0
        ? Math.round(
            completedSessions.reduce((sum, s) => sum + (s.accuracyScore || 0), 0) /
              completedSessions.length
          )
        : 0;

    res.json({
      latestScreening,
      recommendations,
      analytics: {
        streak,
        totalCompleted: completedSessions.length,
        avgAccuracy,
        dailySeries,
      },
      recentSessions: sessions.slice(0, 20),
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load dashboard data', error: err.message });
  }
});

module.exports = router;

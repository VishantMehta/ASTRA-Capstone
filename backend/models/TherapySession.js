const mongoose = require('mongoose');

const therapySessionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    module: {
      type: String,
      enum: ['emotion-mirror', 'magic-canvas', 'magic-drum'],
      required: true,
    },
    status: {
      type: String,
      enum: ['completed', 'skipped'],
      default: 'completed',
    },
    durationSeconds: {
      type: Number,
      required: true,
      min: 0,
    },
    accuracyScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    metrics: {
      // Emotion Mirror
      targetEmotion: { type: String },
      matchedCount: { type: Number, default: 0 },
      attemptsCount: { type: Number, default: 0 },
      // Magic Canvas
      strokesCompleted: { type: Number, default: 0 },
      focusScore: { type: Number, default: 0 },
      // Magic Drum
      beatsHit: { type: Number, default: 0 },
      responseLatencyMs: { type: Number, default: 0 },
      engagementScore: { type: Number, default: 0 },
      // Rewards
      stars: { type: Number, default: 0 },
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('TherapySession', therapySessionSchema);

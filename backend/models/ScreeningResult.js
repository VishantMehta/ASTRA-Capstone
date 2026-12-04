const mongoose = require('mongoose');

const screeningResultSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false,
    },
    group: { type: String, enum: ['child', 'adolescent'] },
    answers: {
      A1: { type: Number, required: true, min: 0, max: 1 },
      A2: { type: Number, required: true, min: 0, max: 1 },
      A3: { type: Number, required: true, min: 0, max: 1 },
      A4: { type: Number, required: true, min: 0, max: 1 },
      A5: { type: Number, required: true, min: 0, max: 1 },
      A6: { type: Number, required: true, min: 0, max: 1 },
      A7: { type: Number, required: true, min: 0, max: 1 },
      A8: { type: Number, required: true, min: 0, max: 1 },
      A9: { type: Number, required: true, min: 0, max: 1 },
      A10: { type: Number, required: true, min: 0, max: 1 },
    },
    age: {
      type: Number,
      required: true,
      min: 1,
      max: 19,
    },
    sex: {
      type: String,
      enum: ['m', 'f'],
      required: true,
    },
    jaundice: {
      type: Boolean,
      required: true,
    },
    familyAsd: {
      type: Boolean,
      required: true,
    },
    qchatScore: {
      type: Number,
      required: true,
      min: 0,
      max: 10,
    },
    riskLevel: {
      type: String,
      // The first three are results saved before the model's own outcome was used.
      enum: ['No Risk', 'Medium Risk', 'High Risk', 'Positive screening', 'Negative screening'],
      required: true,
    },
    probability: {
      type: Number,
      required: true,
      min: 0,
      max: 1,
    },
    recommendedModules: [
      {
        type: String,
        enum: ['emotion-mirror', 'magic-canvas', 'magic-drum'],
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model('ScreeningResult', screeningResultSchema);

const mongoose = require('mongoose');

const resourceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    organizationType: {
      type: String,
      enum: ['NGO', 'Child Psychologist', 'Speech Therapist', 'Occupational Therapist', 'Support Center'],
      required: true,
    },
    city: {
      type: String,
      required: true,
      trim: true,
    },
    state: {
      type: String,
      required: true,
      trim: true,
    },
    specialties: [
      {
        type: String,
        trim: true,
      },
    ],
    supportMode: {
      type: String,
      enum: ['In-Person', 'Online', 'Hybrid'],
      default: 'Hybrid',
    },
    phone: {
      type: String,
      trim: true,
    },
    email: {
      type: String,
      trim: true,
    },
    website: {
      type: String,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    verified: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Resource', resourceSchema);

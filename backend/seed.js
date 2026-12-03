require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const ScreeningResult = require('../models/ScreeningResult');
const TherapySession = require('../models/TherapySession');
const Resource = require('../models/Resource');

const resources = [
  {
    name: 'Action For Autism (AFA)',
    organizationType: 'NGO',
    city: 'New Delhi',
    state: 'Delhi',
    specialties: ['Early Intervention', 'Parent Training', 'Special Education'],
    supportMode: 'Hybrid',
    phone: '+91-11-40540991',
    email: 'helpline@autism-india.org',
    website: 'https://www.autism-india.org',
    description: 'National non-profit organization providing diagnostic support, parent training, and structured educational programs.',
    verified: true,
  },
  {
    name: 'Ummeed Child Development Center',
    organizationType: 'Support Center',
    city: 'Mumbai',
    state: 'Maharashtra',
    specialties: ['Developmental Pediatrics', 'Speech Therapy', 'Occupational Therapy'],
    supportMode: 'Hybrid',
    phone: '+91-22-65528310',
    email: 'info@ummeed.org',
    website: 'https://www.ummeed.org',
    description: 'Multidisciplinary center supporting children with developmental disabilities and their families.',
    verified: true,
  },
  {
    name: 'Com DEALL Trust',
    organizationType: 'Speech Therapist',
    city: 'Bengaluru',
    state: 'Karnataka',
    specialties: ['Communication Therapy', 'Early Intervention', 'Sensory Integration'],
    supportMode: 'In-Person',
    phone: '+91-80-25484863',
    email: 'contact@comdeall.org',
    website: 'https://www.comdeall.org',
    description: 'Focuses on early communication and developmental language intervention for young children.',
    verified: true,
  },
  {
    name: 'Dr. Ananya Rao - Child & Adolescent Clinic',
    organizationType: 'Child Psychologist',
    city: 'Hyderabad',
    state: 'Telangana',
    specialties: ['Behavioral Therapy', 'Family Counseling', 'Developmental Assessment'],
    supportMode: 'Hybrid',
    phone: '+91-40-23354890',
    email: 'appointments@ananyaraoclinic.in',
    website: 'https://example.org/ananya-rao',
    description: 'Clinical child psychologist offering structured behavioral guidance and caregiver coaching.',
    verified: true,
  },
  {
    name: 'Sankalp Sensory & Occupational Care',
    organizationType: 'Occupational Therapist',
    city: 'Chennai',
    state: 'Tamil Nadu',
    specialties: ['Fine Motor Skills', 'Sensory Integration', 'Daily Living Skills'],
    supportMode: 'In-Person',
    phone: '+91-44-28154321',
    email: 'care@sankalpot.in',
    website: 'https://example.org/sankalp-ot',
    description: 'Occupational therapy practice focused on sensory regulation and motor coordination.',
    verified: true,
  },
  {
    name: 'Bubbles Centre for Autism',
    organizationType: 'NGO',
    city: 'Bengaluru',
    state: 'Karnataka',
    specialties: ['Social Skills', 'Play Therapy', 'School Readiness'],
    supportMode: 'In-Person',
    phone: '+91-80-25271234',
    email: 'info@bubblescentre.org',
    website: 'https://example.org/bubbles-centre',
    description: 'Community-led center providing individualized learning plans and peer-play support.',
    verified: true,
  },
];

const seedDatabase = async () => {
  await connectDB();

  await Promise.all([
    User.deleteMany({}),
    ScreeningResult.deleteMany({}),
    TherapySession.deleteMany({}),
    Resource.deleteMany({}),
  ]);

  const demoUser = await User.create({
    name: 'Priya Sharma',
    email: 'caregiver@astra.demo',
    password: 'Password123!',
    role: 'caregiver',
    childProfile: {
      name: 'Aarav',
      age: 6,
      preferredMode: 'caregiver',
    },
  });

  await ScreeningResult.create({
    user: demoUser._id,
    answers: {
      A1: 1,
      A2: 1,
      A3: 0,
      A4: 1,
      A5: 1,
      A6: 0,
      A7: 1,
      A8: 0,
      A9: 1,
      A10: 0,
    },
    age: 6,
    sex: 'm',
    jaundice: false,
    familyAsd: false,
    qchatScore: 6,
    riskLevel: 'Medium Risk',
    probability: 0.64,
    recommendedModules: ['emotion-mirror', 'magic-canvas', 'magic-drum'],
  });

  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const sessionSamples = [
    { daysAgo: 6, module: 'emotion-mirror', status: 'completed', durationSeconds: 240, accuracyScore: 55 },
    { daysAgo: 5, module: 'magic-canvas', status: 'completed', durationSeconds: 300, accuracyScore: 62 },
    { daysAgo: 4, module: 'emotion-mirror', status: 'completed', durationSeconds: 280, accuracyScore: 68 },
    { daysAgo: 3, module: 'magic-drum', status: 'skipped', durationSeconds: 0, accuracyScore: 0 },
    { daysAgo: 2, module: 'emotion-mirror', status: 'completed', durationSeconds: 330, accuracyScore: 76 },
    { daysAgo: 1, module: 'magic-canvas', status: 'completed', durationSeconds: 360, accuracyScore: 81 },
    { daysAgo: 0, module: 'emotion-mirror', status: 'completed', durationSeconds: 390, accuracyScore: 85 },
  ];

  await TherapySession.insertMany(
    sessionSamples.map((s) => ({
      user: demoUser._id,
      module: s.module,
      status: s.status,
      durationSeconds: s.durationSeconds,
      accuracyScore: s.accuracyScore,
      createdAt: new Date(now - s.daysAgo * dayMs),
      updatedAt: new Date(now - s.daysAgo * dayMs),
    }))
  );

  await Resource.insertMany(resources);

  console.log('Database seeded successfully.');
  await mongoose.connection.close();
};

seedDatabase().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});

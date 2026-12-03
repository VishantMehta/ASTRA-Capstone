const express = require('express');
const router = express.Router();
const Resource = require('../models/Resource');

// GET /api/resources?city=&type=&specialty=&q=
router.get('/', async (req, res) => {
  try {
    const { city, type, specialty, q } = req.query;
    const filter = {};

    if (city && city !== 'All') {
      filter.city = { $regex: new RegExp(city, 'i') };
    }
    if (type && type !== 'All') {
      filter.organizationType = type;
    }
    if (specialty && specialty !== 'All') {
      filter.specialties = { $in: [new RegExp(specialty, 'i')] };
    }
    if (q) {
      filter.$or = [
        { name: { $regex: new RegExp(q, 'i') } },
        { description: { $regex: new RegExp(q, 'i') } },
        { city: { $regex: new RegExp(q, 'i') } },
      ];
    }

    const resources = await Resource.find(filter).sort({ name: 1 });
    res.json(resources);
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch resources', error: err.message });
  }
});

module.exports = router;

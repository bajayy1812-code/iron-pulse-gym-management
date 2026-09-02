const express = require('express');

const {
  calculate,
  getHistory,
  getLatest,
} = require('../controllers/fitnessController');

const {
  protect,
} = require('../middleware/authMiddleware');

const router = express.Router();


// Calculate + save fitness metrics
router.post(
  '/calculate',
  protect,
  calculate
);


// Get fitness history
router.get(
  '/history',
  protect,
  getHistory
);


// Get latest fitness calculation
router.get(
  '/latest',
  protect,
  getLatest
);


module.exports = router;
const express = require('express');
const {
  getWorkouts,
  createWorkout,
  updateWorkout,
  deleteWorkout,
} = require('../controllers/workoutController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/authorize');

const router = express.Router();

router.get('/', protect, getWorkouts);
router.post('/', protect, authorize('admin', 'trainer'), createWorkout);
router.put('/:id', protect, authorize('admin', 'trainer'), updateWorkout);
router.delete('/:id', protect, authorize('admin', 'trainer'), deleteWorkout);

module.exports = router;

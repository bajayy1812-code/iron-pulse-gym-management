const express = require('express');
const {
  getProgress,
  createProgress,
  updateProgress,
  deleteProgress,
} = require('../controllers/progressController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', protect, getProgress);
router.post('/', protect, createProgress);
router.put('/:id', protect, updateProgress);
router.delete('/:id', protect, deleteProgress);

module.exports = router;

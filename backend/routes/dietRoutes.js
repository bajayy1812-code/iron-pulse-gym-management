const express = require('express');
const {
  getDiets,
  createDiet,
  updateDiet,
  deleteDiet,
} = require('../controllers/dietController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/authorize');

const router = express.Router();

router.get('/', protect, getDiets);
router.post('/', protect, authorize('admin', 'trainer'), createDiet);
router.put('/:id', protect, authorize('admin', 'trainer'), updateDiet);
router.delete('/:id', protect, authorize('admin', 'trainer'), deleteDiet);

module.exports = router;

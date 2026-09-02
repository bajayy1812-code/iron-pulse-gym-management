const express = require('express');
const {
  getAttendance,
  markAttendance,
  updateAttendance,
  deleteAttendance,
} = require('../controllers/attendanceController');
const { protect } = require('../middleware/authMiddleware');
const { admin } = require('../middleware/adminMiddleware');

const router = express.Router();

router.get('/', protect, getAttendance);
router.post('/', protect, markAttendance);
router.put('/:id', protect, admin, updateAttendance);
router.delete('/:id', protect, admin, deleteAttendance);

module.exports = router;

const express = require('express');
const {
  getProfile,
  updateProfile,
  getAllUsers,
  getUserById,
  getMyAssignedMembers,
  createUser,
  updateUser,
  deleteUser,
  getDashboardStats,
} = require('../controllers/userController');
const { protect } = require('../middleware/authMiddleware');
const { admin } = require('../middleware/adminMiddleware');
const { authorize } = require('../middleware/authorize');

const router = express.Router();

// Member routes
router.get('/profile', protect, getProfile);
router.put('/profile', protect, updateProfile);

// Trainer routes
router.get('/my-members', protect, authorize('trainer'), getMyAssignedMembers);

// Admin routes
router.get('/stats/summary', protect, admin, getDashboardStats);
router.get('/', protect, admin, getAllUsers);
router.post('/', protect, admin, createUser);
router.get('/:id', protect, admin, getUserById);
router.put('/:id', protect, admin, updateUser);
router.delete('/:id', protect, admin, deleteUser);

module.exports = router;

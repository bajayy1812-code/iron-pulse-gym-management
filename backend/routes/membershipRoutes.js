const express = require('express');
const {
  getPlanCatalog,
  getMemberships,
  getMembershipById,
  checkoutMembership,
  createMembership,
  updateMembership,
  deleteMembership,
} = require('../controllers/membershipController');
const { protect } = require('../middleware/authMiddleware');
const { admin } = require('../middleware/adminMiddleware');

const router = express.Router();

router.get('/plans', getPlanCatalog); // public plan/pricing catalog
router.get('/', protect, getMemberships);
router.get('/:id', protect, getMembershipById);
router.post('/checkout', protect, checkoutMembership); // member self-service
router.post('/', protect, admin, createMembership); // admin manual creation
router.put('/:id', protect, admin, updateMembership);
router.delete('/:id', protect, admin, deleteMembership);

module.exports = router;

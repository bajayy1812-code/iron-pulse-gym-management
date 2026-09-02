const express = require('express');
const {
  getPayments,
  createPayment,
  confirmPayment,
  updatePayment,
  deletePayment,
} = require('../controllers/paymentController');
const { protect } = require('../middleware/authMiddleware');
const { admin } = require('../middleware/adminMiddleware');

const router = express.Router();

router.get('/', protect, getPayments);
router.post('/', protect, admin, createPayment); // manual/cash entry, admin-only
router.post('/:id/confirm', protect, confirmPayment); // sandbox gateway confirm
router.put('/:id', protect, admin, updatePayment);
router.delete('/:id', protect, admin, deletePayment);

module.exports = router;

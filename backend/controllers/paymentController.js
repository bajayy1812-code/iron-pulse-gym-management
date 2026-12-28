const asyncHandler = require('../utils/asyncHandler');
const Payment = require('../models/Payment');
const Membership = require('../models/Membership');

// @desc    Get payments (own if member, all if admin)
// @route   GET /api/payment
// @access  Private
const getPayments = asyncHandler(async (req, res) => {
  const filter = req.user.role === 'admin' ? {} : { user: req.user._id };

  const payments = await Payment.find(filter)
    .populate('user', 'name email')
    .populate('membership', 'plan')
    .sort({ createdAt: -1 }).lean();

  res.status(200).json({ success: true, count: payments.length, payments });
});

// @desc    Manually record a completed payment (e.g. cash at the front desk).
//          Admin-only — this is the ONLY way a payment can be created directly
//          as 'completed'. Self-service payments always start 'pending' and
//          must go through /api/payment/:id/confirm (see checkoutMembership).
// @route   POST /api/payment
// @access  Private/Admin
const createPayment = asyncHandler(async (req, res) => {
  const payment = await Payment.create({
    user: req.body.user,
    membership: req.body.membership,
    amount: req.body.amount,
    method: req.body.method || 'cash',
    status: 'completed',
    paymentDate: new Date(),
  });

  if (payment.membership) {
    const membership = await Membership.findById(payment.membership);
    if (membership && membership.status === 'pending') {
      membership.status = 'active';
      membership.startDate = new Date();
      const endDate = new Date(membership.startDate);
      endDate.setMonth(endDate.getMonth() + (membership.durationMonths || 1));
      membership.endDate = endDate;
      await membership.save();
    }
  }

  res.status(201).json({ success: true, message: 'Payment recorded', payment });
});

// @desc    Confirm a pending payment via the sandbox payment gateway.
//          This simulates a real gateway callback: the server, not the
//          client, decides whether the payment succeeded, and this is the
//          only place a payment transitions to 'completed' for self-service
//          checkouts and the only place a 'pending' membership is activated.
// @route   POST /api/payment/:id/confirm
// @access  Private
const confirmPayment = asyncHandler(async (req, res) => {
  const payment = await Payment.findById(req.params.id);
  if (!payment) {
    return res.status(404).json({ success: false, message: 'Payment not found' });
  }

  const isOwner = payment.user.toString() === req.user._id.toString();
  if (!isOwner && req.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Not authorized to confirm this payment' });
  }

  if (payment.status !== 'pending') {
    return res.status(400).json({ success: false, message: `Payment is already ${payment.status}` });
  }

  // Sandbox gateway: always succeeds in dev. A real integration would call
  // out to the provider here and branch on its response instead.
  payment.status = 'completed';
  payment.paymentDate = new Date();
  await payment.save();

  if (payment.membership) {
    const membership = await Membership.findById(payment.membership);
    if (membership && membership.status === 'pending') {
      membership.status = 'active';
      membership.startDate = new Date();
      const endDate = new Date(membership.startDate);
      endDate.setMonth(endDate.getMonth() + (membership.durationMonths || 1));
      membership.endDate = endDate;
      await membership.save();
    }
  }

  res.status(200).json({ success: true, message: 'Payment confirmed, membership activated', payment });
});

// @desc    Update payment (admin)
// @route   PUT /api/payment/:id
// @access  Private/Admin
const updatePayment = asyncHandler(async (req, res) => {
  // Whitelist for the same reason as membership updates: don't let a
  // request body silently reassign `user`/`membership` ownership.
  const allowedFields = ['amount', 'method', 'status', 'transactionId', 'paymentDate'];
  const updates = {};
  allowedFields.forEach((field) => {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  });

  const payment = await Payment.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true,
  });
  if (!payment) return res.status(404).json({ success: false, message: 'Payment not found' });
  res.status(200).json({ success: true, message: 'Payment updated', payment });
});

// @desc    Delete payment (admin)
// @route   DELETE /api/payment/:id
// @access  Private/Admin
const deletePayment = asyncHandler(async (req, res) => {
  const payment = await Payment.findByIdAndDelete(req.params.id);
  if (!payment) return res.status(404).json({ success: false, message: 'Payment not found' });
  res.status(200).json({ success: true, message: 'Payment deleted' });
});

module.exports = { getPayments, createPayment, confirmPayment, updatePayment, deletePayment };

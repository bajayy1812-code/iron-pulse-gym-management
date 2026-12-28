const asyncHandler = require('../utils/asyncHandler');
const Membership = require('../models/Membership');
const Payment = require('../models/Payment');
const { PLAN_CATALOG, getPlanPrice } = require('../config/planCatalog');

// @desc    Get available membership plans and pricing
// @route   GET /api/membership/plans
// @access  Public
const getPlanCatalog = asyncHandler(async (req, res) => {
  res.status(200).json({ success: true, plans: PLAN_CATALOG });
});

// @desc    Get memberships (own if member, all if admin)
// @route   GET /api/membership
// @access  Private
const getMemberships = asyncHandler(async (req, res) => {
  const filter = req.user.role === 'admin' ? {} : { user: req.user._id };

  if (req.query.status) filter.status = req.query.status;

  const memberships = await Membership.find(filter)
    .populate('user', 'name email')
    .sort({ createdAt: -1 }).lean();

  res.status(200).json({ success: true, count: memberships.length, memberships });
});

// @desc    Get single membership
// @route   GET /api/membership/:id
// @access  Private
const getMembershipById = asyncHandler(async (req, res) => {
  const membership = await Membership.findById(req.params.id).populate('user', 'name email');
  if (!membership) return res.status(404).json({ success: false, message: 'Membership not found' });

  // A member may only view their own membership record. Without this check
  // any authenticated member could read any other member's plan/price by
  // guessing/incrementing an id (IDOR).
  const isOwner = membership.user && membership.user._id.toString() === req.user._id.toString();
  if (req.user.role !== 'admin' && !isOwner) {
    return res.status(403).json({ success: false, message: 'Not authorized to view this membership' });
  }

  res.status(200).json({ success: true, membership });
});

// @desc    Create membership (admin)
// @route   POST /api/membership
// @access  Private/Admin
const createMembership = asyncHandler(async (req, res) => {
  const { user, plan, price, durationMonths, features } = req.body;
  const months = durationMonths || 1;

  const startDate = new Date();
  const endDate = new Date(startDate);
  endDate.setMonth(endDate.getMonth() + months);

  // Admins may override price for comps/discounts; otherwise use the catalog.
  const finalPrice = price !== undefined ? price : getPlanPrice(plan, months);

  const membership = await Membership.create({
    user,
    plan,
    price: finalPrice,
    durationMonths: months,
    startDate,
    endDate,
    status: 'active',
    features: features || (PLAN_CATALOG[plan] ? PLAN_CATALOG[plan].features : []),
  });

  res.status(201).json({ success: true, message: 'Membership created', membership });
});

// @desc    Self-service membership checkout (creates a pending membership +
//          a pending payment; membership only becomes active once the
//          payment is confirmed via POST /api/payment/:id/confirm)
// @route   POST /api/membership/checkout
// @access  Private
const checkoutMembership = asyncHandler(async (req, res) => {
  const { plan, durationMonths } = req.body;
  const months = durationMonths === undefined ? 1 : Number(durationMonths);
  if (![1, 3, 6, 12].includes(months) || !['card', 'upi', 'netbanking', 'cash'].includes(req.body.method ?? 'card')) {
    return res.status(400).json({ success: false, message: 'Invalid billing duration or payment method' });
  }

  const price = getPlanPrice(plan, months);
  if (price === null) {
    return res.status(400).json({ success: false, message: `Unknown plan: ${plan}` });
  }

  const startDate = new Date();
  const endDate = new Date(startDate);
  endDate.setMonth(endDate.getMonth() + months);

  const membership = await Membership.create({
    user: req.user._id,
    plan,
    price,
    durationMonths: months,
    startDate,
    endDate,
    status: 'pending',
    features: PLAN_CATALOG[plan].features,
  });

  const payment = await Payment.create({
    user: req.user._id,
    membership: membership._id,
    amount: price,
    method: req.body.method || 'card',
    status: 'pending',
  });

  res.status(201).json({
    success: true,
    message: 'Checkout created. Confirm payment to activate membership.',
    membership,
    payment,
  });
});

// @desc    Update membership (admin)
// @route   PUT /api/membership/:id
// @access  Private/Admin
const updateMembership = asyncHandler(async (req, res) => {
  // Whitelist: an admin editing a membership shouldn't be able to silently
  // reassign it to a different user (or overwrite _id/timestamps) just by
  // however the client happens to construct the request body.
  const allowedFields = ['plan', 'price', 'durationMonths', 'startDate', 'endDate', 'status', 'features'];
  const updates = {};
  allowedFields.forEach((field) => {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  });

  const membership = await Membership.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true,
  });
  if (!membership) return res.status(404).json({ success: false, message: 'Membership not found' });
  res.status(200).json({ success: true, message: 'Membership updated', membership });
});

// @desc    Delete membership (admin)
// @route   DELETE /api/membership/:id
// @access  Private/Admin
const deleteMembership = asyncHandler(async (req, res) => {
  const membership = await Membership.findByIdAndDelete(req.params.id);
  if (!membership) return res.status(404).json({ success: false, message: 'Membership not found' });
  res.status(200).json({ success: true, message: 'Membership deleted' });
});

module.exports = {
  getPlanCatalog,
  getMemberships,
  getMembershipById,
  checkoutMembership,
  createMembership,
  updateMembership,
  deleteMembership,
};

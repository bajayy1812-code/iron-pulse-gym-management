const asyncHandler = require('../utils/asyncHandler');
const Diet = require('../models/Diet');
const { getAssignedMemberIds, isAssignedToTrainer } = require('../utils/trainerScope');

// @desc    Get diet plans (own if member, assigned-members' if trainer, all if admin)
// @route   GET /api/diet
// @access  Private
const getDiets = asyncHandler(async (req, res) => {
  let filter;
  if (req.user.role === 'admin') {
    filter = {};
  } else if (req.user.role === 'trainer') {
    const memberIds = await getAssignedMemberIds(req.user._id);
    filter = { user: { $in: memberIds } };
  } else {
    filter = { user: req.user._id };
  }

  const diets = await Diet.find(filter).populate('user', 'name email').sort({ createdAt: -1 });
  res.status(200).json({ success: true, count: diets.length, diets });
});

// @desc    Create diet plan
// @route   POST /api/diet
// @access  Private/Admin,Trainer
const createDiet = asyncHandler(async (req, res) => {
  if (req.user.role === 'trainer') {
    const allowed = await isAssignedToTrainer(req.user._id, req.body.user);
    if (!allowed) {
      return res.status(403).json({ success: false, message: 'You can only create plans for your assigned members' });
    }
  }

  const diet = await Diet.create({ ...req.body, assignedBy: req.user._id });
  res.status(201).json({ success: true, message: 'Diet plan created', diet });
});

// @desc    Update diet plan
// @route   PUT /api/diet/:id
// @access  Private/Admin,Trainer
const updateDiet = asyncHandler(async (req, res) => {
  const existing = await Diet.findById(req.params.id);
  if (!existing) return res.status(404).json({ success: false, message: 'Diet plan not found' });

  if (req.user.role === 'trainer') {
    const allowed = await isAssignedToTrainer(req.user._id, existing.user);
    if (!allowed) {
      return res.status(403).json({ success: false, message: 'You can only update plans for your assigned members' });
    }
  }

  // Whitelist for the same reason as the workout controller: prevents a
  // trainer from reassigning a plan to a member outside their scope via the
  // request body.
  const allowedFields = ['title', 'goal', 'dailyCalorieTarget', 'meals'];
  const updates = {};
  allowedFields.forEach((field) => {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  });

  const diet = await Diet.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true,
  });
  res.status(200).json({ success: true, message: 'Diet plan updated', diet });
});

// @desc    Delete diet plan
// @route   DELETE /api/diet/:id
// @access  Private/Admin,Trainer
const deleteDiet = asyncHandler(async (req, res) => {
  const existing = await Diet.findById(req.params.id);
  if (!existing) return res.status(404).json({ success: false, message: 'Diet plan not found' });

  if (req.user.role === 'trainer') {
    const allowed = await isAssignedToTrainer(req.user._id, existing.user);
    if (!allowed) {
      return res.status(403).json({ success: false, message: 'You can only delete plans for your assigned members' });
    }
  }

  await Diet.findByIdAndDelete(req.params.id);
  res.status(200).json({ success: true, message: 'Diet plan deleted' });
});

module.exports = { getDiets, createDiet, updateDiet, deleteDiet };

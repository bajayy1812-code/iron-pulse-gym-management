const asyncHandler = require('../utils/asyncHandler');
const Workout = require('../models/Workout');
const { getAssignedMemberIds, isAssignedToTrainer } = require('../utils/trainerScope');

// @desc    Get workout plans (own if member, assigned-members' if trainer, all if admin)
// @route   GET /api/workout
// @access  Private
const getWorkouts = asyncHandler(async (req, res) => {
  let filter;
  if (req.user.role === 'admin') {
    filter = {};
  } else if (req.user.role === 'trainer') {
    const memberIds = await getAssignedMemberIds(req.user._id);
    filter = { user: { $in: memberIds } };
  } else {
    filter = { user: req.user._id };
  }

  const workouts = await Workout.find(filter).populate('user', 'name email').sort({ createdAt: -1 });
  res.status(200).json({ success: true, count: workouts.length, workouts });
});

// @desc    Create workout plan
// @route   POST /api/workout
// @access  Private/Admin,Trainer
const createWorkout = asyncHandler(async (req, res) => {
  if (req.user.role === 'trainer') {
    const allowed = await isAssignedToTrainer(req.user._id, req.body.user);
    if (!allowed) {
      return res.status(403).json({ success: false, message: 'You can only create plans for your assigned members' });
    }
  }

  const workout = await Workout.create({ ...req.body, assignedBy: req.user._id });
  res.status(201).json({ success: true, message: 'Workout plan created', workout });
});

// @desc    Update workout plan
// @route   PUT /api/workout/:id
// @access  Private/Admin,Trainer
const updateWorkout = asyncHandler(async (req, res) => {
  const existing = await Workout.findById(req.params.id);
  if (!existing) return res.status(404).json({ success: false, message: 'Workout plan not found' });

  if (req.user.role === 'trainer') {
    const allowed = await isAssignedToTrainer(req.user._id, existing.user);
    if (!allowed) {
      return res.status(403).json({ success: false, message: 'You can only update plans for your assigned members' });
    }
  }

  // Whitelist: without this, a trainer could pass `user: <someone else's id>`
  // in the body and reassign this workout to a member outside their scope,
  // even though the ownership check above only verified the *existing*
  // assignment.
  const allowedFields = ['title', 'goal', 'schedule'];
  const updates = {};
  allowedFields.forEach((field) => {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  });

  const workout = await Workout.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true,
  });
  res.status(200).json({ success: true, message: 'Workout plan updated', workout });
});

// @desc    Delete workout plan
// @route   DELETE /api/workout/:id
// @access  Private/Admin,Trainer
const deleteWorkout = asyncHandler(async (req, res) => {
  const existing = await Workout.findById(req.params.id);
  if (!existing) return res.status(404).json({ success: false, message: 'Workout plan not found' });

  if (req.user.role === 'trainer') {
    const allowed = await isAssignedToTrainer(req.user._id, existing.user);
    if (!allowed) {
      return res.status(403).json({ success: false, message: 'You can only delete plans for your assigned members' });
    }
  }

  await Workout.findByIdAndDelete(req.params.id);
  res.status(200).json({ success: true, message: 'Workout plan deleted' });
});

module.exports = { getWorkouts, createWorkout, updateWorkout, deleteWorkout };

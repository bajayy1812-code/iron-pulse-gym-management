const asyncHandler = require('../utils/asyncHandler');
const Progress = require('../models/Progress');
const { getAssignedMemberIds, isAssignedToTrainer } = require('../utils/trainerScope');

// Resolves which user's progress a request is allowed to target.
// Members always act on themselves; admin/trainer must specify ?user=<id>
// (trainer restricted to their assigned members).
const resolveTargetUserId = async (req) => {
  if (req.user.role === 'member') return req.user._id.toString();

  const targetId = req.query.user || req.body.user;
  if (!targetId) return null;

  if (req.user.role === 'trainer') {
    const allowed = await isAssignedToTrainer(req.user._id, targetId);
    return allowed ? targetId : null;
  }

  return targetId; // admin
};

// @desc    Get progress history for a user (self, or a specified member if admin/trainer)
// @route   GET /api/progress
// @access  Private
const getProgress = asyncHandler(async (req, res) => {
  let filter;

  if (req.user.role === 'admin' && !req.query.user) {
    filter = {}; // admin browsing everything
  } else {
    const targetUserId = await resolveTargetUserId(req);
    if (!targetUserId) {
      return res.status(403).json({ success: false, message: 'Not authorized to view this user\'s progress' });
    }
    filter = { user: targetUserId };
  }

  const entries = await Progress.find(filter).populate('user', 'name email').sort({ date: 1 });

  let summary = null;
  if (entries.length > 0) {
    const first = entries[0];
    const last = entries[entries.length - 1];
    summary = {
      startingWeight: first.weight,
      currentWeight: last.weight,
      weightChange: +(last.weight - first.weight).toFixed(2),
      entriesCount: entries.length,
      firstEntryDate: first.date,
      lastEntryDate: last.date,
    };
  }

  res.status(200).json({ success: true, count: entries.length, summary, entries });
});

// @desc    Log a new progress entry
// @route   POST /api/progress
// @access  Private
const createProgress = asyncHandler(async (req, res) => {
  const targetUserId = await resolveTargetUserId(req);
  if (!targetUserId) {
    return res.status(403).json({ success: false, message: 'Not authorized to log progress for this user' });
  }

  const { weight, bodyFatPercent, measurements, notes, date } = req.body;

  if (!weight || weight <= 0) {
    return res.status(400).json({ success: false, message: 'A valid weight is required' });
  }

  const entry = await Progress.create({
    user: targetUserId,
    weight,
    bodyFatPercent,
    measurements,
    notes,
    date: date || Date.now(),
    recordedBy: req.user._id,
  });

  res.status(201).json({ success: true, message: 'Progress entry logged', entry });
});

// @desc    Update a progress entry
// @route   PUT /api/progress/:id
// @access  Private
const updateProgress = asyncHandler(async (req, res) => {
  const entry = await Progress.findById(req.params.id);
  if (!entry) return res.status(404).json({ success: false, message: 'Progress entry not found' });

  const isOwner = entry.user.toString() === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';
  const isTrainerAllowed =
    req.user.role === 'trainer' && (await isAssignedToTrainer(req.user._id, entry.user));

  if (!isOwner && !isAdmin && !isTrainerAllowed) {
    return res.status(403).json({ success: false, message: 'Not authorized to edit this entry' });
  }

  const allowedFields = ['weight', 'bodyFatPercent', 'measurements', 'notes', 'date'];
  allowedFields.forEach((field) => {
    if (req.body[field] !== undefined) entry[field] = req.body[field];
  });

  await entry.save();
  res.status(200).json({ success: true, message: 'Progress entry updated', entry });
});

// @desc    Delete a progress entry
// @route   DELETE /api/progress/:id
// @access  Private
const deleteProgress = asyncHandler(async (req, res) => {
  const entry = await Progress.findById(req.params.id);
  if (!entry) return res.status(404).json({ success: false, message: 'Progress entry not found' });

  const isOwner = entry.user.toString() === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';
  const isTrainerAllowed =
    req.user.role === 'trainer' && (await isAssignedToTrainer(req.user._id, entry.user));

  if (!isOwner && !isAdmin && !isTrainerAllowed) {
    return res.status(403).json({ success: false, message: 'Not authorized to delete this entry' });
  }

  await Progress.findByIdAndDelete(req.params.id);
  res.status(200).json({ success: true, message: 'Progress entry deleted' });
});

module.exports = { getProgress, createProgress, updateProgress, deleteProgress };

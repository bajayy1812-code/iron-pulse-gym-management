const asyncHandler = require('../utils/asyncHandler');
const Attendance = require('../models/Attendance');

// @desc    Get attendance records (own if member, all if admin)
// @route   GET /api/attendance
// @access  Private
const getAttendance = asyncHandler(async (req, res) => {
  const filter = req.user.role === 'admin' ? {} : { user: req.user._id };

  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 20;
  const skip = (page - 1) * limit;

  const total = await Attendance.countDocuments(filter);
  const records = await Attendance.find(filter)
    .populate('user', 'name email')
    .sort({ date: -1 })
    .skip(skip)
    .limit(limit);

  res.status(200).json({
    success: true,
    count: records.length,
    total,
    page,
    pages: Math.ceil(total / limit),
    records,
  });
});

// @desc    Mark check-in (self check-in)
// @route   POST /api/attendance
// @access  Private
const markAttendance = asyncHandler(async (req, res) => {
  const userId = req.user.role === 'admin' && req.body.user ? req.body.user : req.user._id;

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date();
  endOfDay.setHours(23, 59, 59, 999);

  const existing = await Attendance.findOne({
    user: userId,
    date: { $gte: startOfDay, $lte: endOfDay },
  });

  if (existing) {
    return res.status(400).json({ success: false, message: 'Attendance already marked for today' });
  }

  const record = await Attendance.create({
    user: userId,
    status: req.body.status || 'present',
  });

  res.status(201).json({ success: true, message: 'Attendance marked', record });
});

// @desc    Update attendance record (admin)
// @route   PUT /api/attendance/:id
// @access  Private/Admin
const updateAttendance = asyncHandler(async (req, res) => {
  // Whitelist for the same reason as membership/payment updates.
  const allowedFields = ['status', 'date'];
  const updates = {};
  allowedFields.forEach((field) => {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  });

  const record = await Attendance.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true,
  });
  if (!record) return res.status(404).json({ success: false, message: 'Record not found' });
  res.status(200).json({ success: true, message: 'Attendance updated', record });
});

// @desc    Delete attendance record (admin)
// @route   DELETE /api/attendance/:id
// @access  Private/Admin
const deleteAttendance = asyncHandler(async (req, res) => {
  const record = await Attendance.findByIdAndDelete(req.params.id);
  if (!record) return res.status(404).json({ success: false, message: 'Record not found' });
  res.status(200).json({ success: true, message: 'Attendance record deleted' });
});

module.exports = { getAttendance, markAttendance, updateAttendance, deleteAttendance };

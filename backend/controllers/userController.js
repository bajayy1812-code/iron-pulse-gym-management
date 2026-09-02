const asyncHandler = require('../utils/asyncHandler');
const User = require('../models/User');

// @desc    Get logged-in user's profile
// @route   GET /api/users/profile
// @access  Private
const getProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).populate('trainer', 'name email phone');
  res.status(200).json({ success: true, user });
});

// @desc    Update logged-in user's profile
// @route   PUT /api/users/profile
// @access  Private
const updateProfile = asyncHandler(async (req, res) => {
  const allowedFields = [
    'name',
    'phone',
    'age',
    'gender',
    'height',
    'weight',
    'profileImage',
    'activityLevel',
    'fitnessGoal',
  ];
  const updates = {};
  allowedFields.forEach((field) => {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  });

  const user = await User.findByIdAndUpdate(req.user._id, updates, {
    new: true,
    runValidators: true,
  }).populate('trainer', 'name email phone');

  res.status(200).json({ success: true, message: 'Profile updated', user });
});

// @desc    Get all users (admin)
// @route   GET /api/users
// @access  Private/Admin
const getAllUsers = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;
  const skip = (page - 1) * limit;

  const query = {};

  if (req.query.search) {
    query.$or = [
      { name: { $regex: req.query.search, $options: 'i' } },
      { email: { $regex: req.query.search, $options: 'i' } },
    ];
  }

  if (req.query.role) {
    query.role = req.query.role;
  }

  if (req.query.isActive !== undefined) {
    query.isActive = req.query.isActive === 'true';
  }

  const total = await User.countDocuments(query);
  const users = await User.find(query)
    .populate('trainer', 'name email')
    .skip(skip)
    .limit(limit)
    .sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    count: users.length,
    total,
    page,
    pages: Math.ceil(total / limit) || 1,
    users,
  });
});

// @desc    Get single user by id (admin)
// @route   GET /api/users/:id
// @access  Private/Admin
const getUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ success: false, message: 'User not found' });
  res.status(200).json({ success: true, user });
});

// @desc    Create a member (admin)
// @route   POST /api/users
// @access  Private/Admin
const createUser = asyncHandler(async (req, res) => {
  const { name, email, password, phone, role, age, gender } = req.body;

  const exists = await User.findOne({ email });
  if (exists) return res.status(400).json({ success: false, message: 'Email already in use' });

  const user = await User.create({ name, email, password, phone, role, age, gender });
  res.status(201).json({ success: true, message: 'Member created', user });
});

// @desc    Update any user (admin)
// @route   PUT /api/users/:id
// @access  Private/Admin
const updateUser = asyncHandler(async (req, res) => {
  const allowedFields = ['name', 'phone', 'age', 'gender', 'height', 'weight', 'role', 'isActive', 'trainer'];
  const updates = {};
  allowedFields.forEach((field) => {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  });

  const user = await User.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true,
  });

  if (!user) return res.status(404).json({ success: false, message: 'User not found' });
  res.status(200).json({ success: true, message: 'User updated', user });
});

// @desc    Delete a user (admin)
// @route   DELETE /api/users/:id
// @access  Private/Admin
const deleteUser = asyncHandler(async (req, res) => {
  const user = await User.findByIdAndDelete(req.params.id);
  if (!user) return res.status(404).json({ success: false, message: 'User not found' });
  res.status(200).json({ success: true, message: 'User deleted' });
});

// @desc    Get members assigned to the logged-in trainer
// @route   GET /api/users/my-members
// @access  Private/Trainer
const getMyAssignedMembers = asyncHandler(async (req, res) => {
  const members = await User.find({ trainer: req.user._id, role: 'member' }).sort({ name: 1 });
  res.status(200).json({ success: true, count: members.length, members });
});

// @desc    Admin dashboard stats
// @route   GET /api/users/stats/summary
// @access  Private/Admin
const getDashboardStats = asyncHandler(async (req, res) => {
  const totalMembers = await User.countDocuments({ role: 'member' });
  const activeMembers = await User.countDocuments({ role: 'member', isActive: true });

  res.status(200).json({
    success: true,
    stats: {
      totalMembers,
      activeMembers,
      inactiveMembers: totalMembers - activeMembers,
    },
  });
});

module.exports = {
  getProfile,
  updateProfile,
  getAllUsers,
  getUserById,
  getMyAssignedMembers,
  createUser,
  updateUser,
  deleteUser,
  getDashboardStats,
};

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: 2,
      maxlength: 60,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: 6,
      select: false,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    role: {
      type: String,
      enum: ['member', 'admin', 'trainer'],
      default: 'member',
    },
    age: { type: Number, min: 10, max: 100 },
    gender: { type: String, enum: ['male', 'female', 'other'], default: 'other' },
    height: { type: Number, default: 0 }, // cm
    weight: { type: Number, default: 0 }, // kg
    profileImage: { type: String, default: '' },
    resetDigest: { type: String, select: false },
    resetUntil: { type: Date, select: false },
    sessionVersion: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    joinDate: { type: Date, default: Date.now },
    // For members: the trainer assigned to them (set by an admin).
    // For trainers: unused.
    trainer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    activityLevel: {
      type: String,
      enum: ['sedentary', 'light', 'moderate', 'active', 'very-active', 'extreme', ''],
      default: 'moderate',
    },
    fitnessGoal: {
      type: String,
      enum: ['weight-loss', 'maintenance', 'lean-bulk', 'muscle-gain', ''],
      default: 'maintenance',
    },
  },
  { timestamps: true }
);

// Hash password before saving
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Instance method to compare passwords
userSchema.methods.matchPassword = async function (enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

// Virtual: BMI (kept for convenience; also computed on frontend)
userSchema.virtual('bmi').get(function () {
  if (!this.height || !this.weight) return null;
  const heightInMeters = this.height / 100;
  return +(this.weight / (heightInMeters * heightInMeters)).toFixed(2);
});

userSchema.set('toJSON', { virtuals: true });

module.exports = mongoose.model('User', userSchema);

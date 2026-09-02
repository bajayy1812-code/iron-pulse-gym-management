const mongoose = require('mongoose');

const exerciseSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    sets: { type: Number, default: 3 },
    reps: { type: String, default: '10-12' },
    restSeconds: { type: Number, default: 60 },
  },
  { _id: false }
);

const workoutSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: { type: String, required: true },
    goal: {
      type: String,
      enum: ['weight-loss', 'muscle-gain', 'endurance', 'general-fitness'],
      default: 'general-fitness',
    },
    schedule: [
      {
        day: { type: String, required: true }, // e.g. Monday
        focus: { type: String, default: '' }, // e.g. Chest & Triceps
        exercises: [exerciseSchema],
      },
    ],
    assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Workout', workoutSchema);

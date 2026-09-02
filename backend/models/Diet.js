const mongoose = require('mongoose');

const mealSchema = new mongoose.Schema(
  {
    name: { type: String, required: true }, // e.g. Breakfast
    items: [{ type: String }],
    calories: { type: Number, default: 0 },
  },
  { _id: false }
);

const dietSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: { type: String, required: true },
    goal: {
      type: String,
      enum: ['weight-loss', 'muscle-gain', 'maintenance'],
      default: 'maintenance',
    },
    dailyCalorieTarget: { type: Number, default: 2000 },
    meals: [mealSchema],
    assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Diet', dietSchema);

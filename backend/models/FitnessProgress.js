const mongoose = require('mongoose');

const fitnessProgressSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    height: {
      type: Number,
      required: true,
      min: 50,
      max: 250,
    },

    weight: {
      type: Number,
      required: true,
      min: 20,
      max: 300,
    },

    bmi: {
      type: Number,
      required: true,
    },

    bmiCategory: {
      type: String,
      required: true,
    },

    bmr: {
      type: Number,
      required: true,
    },

    maintenanceCalories: {
      type: Number,
      required: true,
    },

    // Activity level used to calculate maintenance calories
    activityLevel: {
      type: String,
      enum: [
        'sedentary',
        'light',
        'moderate',
        'active',
        'very-active',
        'extreme',
      ],
      required: true,
    },

    goal: {
      type: String,
      enum: [
        'weight-loss',
        'maintenance',
        'lean-bulk',
        'muscle-gain',
      ],
      required: true,
    },

    targetCalories: {
      type: Number,
      required: true,
    },

    protein: {
      type: Number,
      required: true,
    },

    carbs: {
      type: Number,
      required: true,
    },

    fat: {
      type: Number,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);


// Fast lookup for a user's fitness history
fitnessProgressSchema.index({
  user: 1,
  createdAt: -1,
});


module.exports = mongoose.model(
  'FitnessProgress',
  fitnessProgressSchema
);
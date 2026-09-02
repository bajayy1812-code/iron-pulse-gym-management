const mongoose = require('mongoose');

const progressSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    date: { type: Date, default: Date.now },
    weight: { type: Number, required: true }, // kg
    bodyFatPercent: { type: Number, min: 0, max: 100 },
    measurements: {
      chest: { type: Number }, // cm
      waist: { type: Number },
      arms: { type: Number },
      thighs: { type: Number },
    },
    notes: { type: String, trim: true, maxlength: 500 },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

progressSchema.index({ user: 1, date: -1 });

module.exports = mongoose.model('Progress', progressSchema);

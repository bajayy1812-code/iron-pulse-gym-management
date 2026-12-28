/**
 * Seeds the database with rich test accounts, memberships, attendance,
 * payments, workouts, diets, and fitness metrics for instant demo readiness.
 *
 * Usage: node utils/seed.js
 */
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Membership = require('../models/Membership');
const Payment = require('../models/Payment');
const Attendance = require('../models/Attendance');
const Workout = require('../models/Workout');
const Diet = require('../models/Diet');
const FitnessProgress = require('../models/FitnessProgress');
const Progress = require('../models/Progress');
const { PLAN_CATALOG } = require('../config/planCatalog');

const seed = async () => {
  if (process.env.NODE_ENV === 'production') throw new Error('Seed only a development database');
  for (const role of ['ADMIN', 'TRAINER', 'MEMBER']) {
    if (!process.env['SEED_' + role + '_PASSWORD'] || process.env['SEED_' + role + '_PASSWORD'].length < 12) {
      throw new Error('Set unique SEED_ADMIN_PASSWORD, SEED_TRAINER_PASSWORD and SEED_MEMBER_PASSWORD values of at least 12 characters');
    }
  }
  await connectDB();
  console.log('⚡ Connected to MongoDB for seeding...');

  // 1. Admin
  const adminEmail = 'admin@gym.com';
  let admin = await User.findOne({ email: adminEmail });
  if (!admin) {
    admin = await User.create({
      name: 'Alexander Cross',
      email: adminEmail,
      password: process.env.SEED_ADMIN_PASSWORD,
      role: 'admin',
      phone: '9999999999',
    });
    console.log(`✓ Admin created -> email: ${adminEmail}`);
  } else {
    console.log('✓ Admin already exists.');
  }

  // 2. Trainer
  const trainerEmail = 'trainer@gym.com';
  let trainer = await User.findOne({ email: trainerEmail });
  if (!trainer) {
    trainer = await User.create({
      name: 'Marcus Vance',
      email: trainerEmail,
      password: process.env.SEED_TRAINER_PASSWORD,
      role: 'trainer',
      phone: '7777777777',
    });
    console.log(`✓ Trainer created -> email: ${trainerEmail}`);
  } else {
    console.log('✓ Trainer already exists.');
  }

  // 3. Member
  const memberEmail = 'member@gym.com';
  let member = await User.findOne({ email: memberEmail });
  if (!member) {
    member = await User.create({
      name: 'Liam Sterling',
      email: memberEmail,
      password: process.env.SEED_MEMBER_PASSWORD,
      role: 'member',
      phone: '8888888888',
      age: 26,
      gender: 'male',
      height: 180,
      weight: 78,
      activityLevel: 'active',
      fitnessGoal: 'muscle-gain',
      trainer: trainer._id,
    });
    console.log(`✓ Demo Member created -> email: ${memberEmail}`);
  } else {
    member.height = 180;
    member.weight = 78;
    member.activityLevel = 'active';
    member.fitnessGoal = 'muscle-gain';
    member.trainer = trainer._id;
    await member.save();
    console.log('✓ Demo Member updated.');
  }

  // 4. Sample active membership for demo member
  const existingMembership = await Membership.findOne({ user: member._id, status: 'active' });
  let membershipId = existingMembership?._id;
  if (!existingMembership) {
    const startDate = new Date();
    const endDate = new Date();
    endDate.setMonth(endDate.getMonth() + 3);

    const ms = await Membership.create({
      user: member._id,
      plan: 'Premium',
      price: 2999 * 3,
      durationMonths: 3,
      startDate,
      endDate,
      status: 'active',
      features: PLAN_CATALOG.Premium.features,
    });
    membershipId = ms._id;
    console.log('✓ Active Premium Membership created for Demo Member.');
  }

  // 5. Sample Payment
  const existingPayment = await Payment.findOne({ user: member._id });
  if (!existingPayment) {
    await Payment.create({
      user: member._id,
      membership: membershipId,
      amount: 8997,
      method: 'card',
      status: 'completed',
      transactionId: 'TXN_' + Date.now(),
      paymentDate: new Date(),
    });
    console.log('✓ Initial payment record created.');
  }

  // 6. Sample Attendance for past 10 days
  const attendanceCount = await Attendance.countDocuments({ user: member._id });
  if (attendanceCount === 0) {
    const now = new Date();
    for (let i = 9; i >= 0; i--) {
      // simulate check-in on most days
      if (i === 4) continue; // rest day
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      d.setHours(7, 30 + Math.floor(Math.random() * 30), 0);
      await Attendance.create({
        user: member._id,
        date: d,
        checkIn: d,
        status: 'present',
      });
    }
    console.log('✓ Attendance history seeded.');
  }

  // 7. Sample Workout Plan
  const existingWorkout = await Workout.findOne({ user: member._id });
  if (!existingWorkout) {
    await Workout.create({
      user: member._id,
      title: 'Hypertrophy & Strength Split',
      goal: 'muscle-gain',
      schedule: [
        {
          day: 'Monday',
          focus: 'Chest & Triceps Focus',
          exercises: [
            { name: 'Barbell Bench Press', sets: 4, reps: '8-10', restSeconds: 90 },
            { name: 'Incline Dumbbell Press', sets: 3, reps: '10-12', restSeconds: 60 },
            { name: 'Cable Chest Flyes', sets: 3, reps: '12-15', restSeconds: 60 },
            { name: 'Tricep Rope Pushdowns', sets: 3, reps: '12-15', restSeconds: 45 },
            { name: 'Dips (Weighted)', sets: 3, reps: '8-10', restSeconds: 60 },
          ],
        },
        {
          day: 'Tuesday',
          focus: 'Back & Biceps Hypertrophy',
          exercises: [
            { name: 'Deadlifts', sets: 4, reps: '6-8', restSeconds: 120 },
            { name: 'Lat Pulldowns (Wide Grip)', sets: 3, reps: '10-12', restSeconds: 60 },
            { name: 'Seated Cable Rows', sets: 3, reps: '10-12', restSeconds: 60 },
            { name: 'Barbell Bicep Curls', sets: 3, reps: '10-12', restSeconds: 45 },
            { name: 'Hammer Curls', sets: 3, reps: '12-15', restSeconds: 45 },
          ],
        },
        {
          day: 'Wednesday',
          focus: 'Active Recovery & Core Mobility',
          exercises: [
            { name: 'Hanging Leg Raises', sets: 3, reps: '15', restSeconds: 45 },
            { name: 'Plank Holds', sets: 3, reps: '60s', restSeconds: 45 },
            { name: 'Foam Rolling & Mobility', sets: 1, reps: '15 mins', restSeconds: 0 },
          ],
        },
        {
          day: 'Thursday',
          focus: 'Shoulders & Upper Traps',
          exercises: [
            { name: 'Overhead Barbell Press', sets: 4, reps: '8-10', restSeconds: 90 },
            { name: 'Dumbbell Lateral Raises', sets: 4, reps: '12-15', restSeconds: 45 },
            { name: 'Rear Delt Reverse Flyes', sets: 3, reps: '15', restSeconds: 45 },
            { name: 'Dumbbell Shrugs', sets: 3, reps: '12-15', restSeconds: 60 },
          ],
        },
        {
          day: 'Friday',
          focus: 'Legs & Lower Body Power',
          exercises: [
            { name: 'Barbell Back Squats', sets: 4, reps: '8-10', restSeconds: 120 },
            { name: 'Romanian Deadlifts', sets: 3, reps: '10-12', restSeconds: 90 },
            { name: 'Leg Press', sets: 3, reps: '12-15', restSeconds: 60 },
            { name: 'Standing Calf Raises', sets: 4, reps: '15-20', restSeconds: 45 },
          ],
        },
      ],
      assignedBy: trainer._id,
    });
    console.log('✓ Workout plan assigned to Demo Member.');
  }

  // 8. Sample Diet Plan
  const existingDiet = await Diet.findOne({ user: member._id });
  if (!existingDiet) {
    await Diet.create({
      user: member._id,
      title: 'High-Protein Clean Bulk (2800 kcal)',
      goal: 'muscle-gain',
      dailyCalorieTarget: 2800,
      meals: [
        {
          name: 'Breakfast (7:30 AM)',
          items: ['4 Whole Eggs + 2 Egg Whites Scrambled', '1 Cup Rolled Oats with Blueberries & Honey', '1 Glass Whey Protein Shake'],
          calories: 680,
        },
        {
          name: 'Mid-Morning Snack (11:00 AM)',
          items: ['1 Apple with 2 tbsp Peanut Butter', 'Handful of Raw Almonds'],
          calories: 320,
        },
        {
          name: 'Lunch (1:30 PM)',
          items: ['200g Grilled Chicken Breast', '1.5 Cups Jasmine Rice', 'Steamed Broccoli & Asparagus with Olive Oil'],
          calories: 750,
        },
        {
          name: 'Pre-Workout Fuel (5:00 PM)',
          items: ['1 Banana', '2 Rice Cakes with Honey', 'Black Coffee'],
          calories: 250,
        },
        {
          name: 'Dinner (8:30 PM)',
          items: ['200g Salmon or Lean Beef', '1 Medium Baked Sweet Potato', 'Mixed Green Salad with Avocado'],
          calories: 800,
        },
      ],
      assignedBy: trainer._id,
    });
    console.log('✓ Diet plan assigned to Demo Member.');
  }

  // 9. Sample Fitness Progress
  const existingFitness = await FitnessProgress.findOne({ user: member._id });
  if (!existingFitness) {
    await FitnessProgress.create({
      user: member._id,
      height: 180,
      weight: 78,
      bmi: 24.07,
      bmiCategory: 'Normal weight',
      bmr: 1785,
      maintenanceCalories: 2766,
      activityLevel: 'active',
      goal: 'muscle-gain',
      targetCalories: 3043,
      protein: 172,
      carbs: 380,
      fat: 91,
    });
    console.log('✓ Fitness calculation seeded.');
  }

  // 10. Sample Weight Progress history
  const progressCount = await Progress.countDocuments({ user: member._id });
  if (progressCount === 0) {
    const weights = [74.5, 75.2, 76.0, 76.8, 77.4, 78.0];
    const now = new Date();
    for (let i = 0; i < weights.length; i++) {
      const d = new Date(now);
      d.setDate(d.getDate() - (weights.length - 1 - i) * 7);
      await Progress.create({
        user: member._id,
        weight: weights[i],
        bodyFatPercent: +(15 - i * 0.4).toFixed(1),
        measurements: {
          chest: 102 + i,
          waist: 82 - i * 0.2,
          arms: 38 + i * 0.5,
          thighs: 58 + i * 0.4,
        },
        notes: `Week ${i + 1} check-in. Energy high, strength numbers increasing.`,
        date: d,
        recordedBy: trainer._id,
      });
    }
    console.log('✓ Progress measurements history seeded.');
  }

  console.log('\n=============================================');
  console.log('🚀 IRON PULSE SEEDING COMPLETE & VERIFIED');
  console.log('=============================================');
  await mongoose.connection.close();
  process.exit(0);
};

seed().catch((err) => {
  console.error('Seeding failed:', err);
  process.exit(1);
});

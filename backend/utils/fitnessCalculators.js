/**
 * Fitness calculation formulas.
 *
 * Pure functions only.
 * No database or HTTP logic belongs here.
 */

const ACTIVITY_MULTIPLIERS = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  'very-active': 1.9,

  // Backward compatibility with existing users
  extreme: 1.9,
};

const GOAL_ADJUSTMENTS = {
  'weight-loss': {
    calorieMultiplier: 0.8,
    proteinPerKg: 2.0,
  },

  maintenance: {
    calorieMultiplier: 1.0,
    proteinPerKg: 1.6,
  },

  'lean-bulk': {
    calorieMultiplier: 1.1,
    proteinPerKg: 1.8,
  },

  'muscle-gain': {
    calorieMultiplier: 1.15,
    proteinPerKg: 2.0,
  },

  // Backward compatibility
  bulk: {
    calorieMultiplier: 1.2,
    proteinPerKg: 1.6,
  },
};


/**
 * BMI
 */
const calculateBMI = (weightKg, heightCm) => {
  const heightM = heightCm / 100;

  if (!(heightM > 0 && weightKg > 0) || !Number.isFinite(heightM) || !Number.isFinite(Number(weightKg))) {
    return null;
  }

  return +(
    weightKg / (heightM * heightM)
  ).toFixed(2);
};


/**
 * BMI category
 */
const getBMICategory = (bmi) => {
  if (bmi < 18.5) return 'underweight';

  if (bmi < 25) return 'normal';

  if (bmi < 30) return 'overweight';

  return 'obese';
};


/**
 * Mifflin-St Jeor BMR
 */
const calculateBMR = (
  weightKg,
  heightCm,
  age,
  gender
) => {

  const base =
    10 * weightKg +
    6.25 * heightCm -
    5 * age;

  if (gender === 'male') {
    return Math.round(base + 5);
  }

  if (gender === 'female') {
    return Math.round(base - 161);
  }

  return null;
};


/**
 * TDEE / Maintenance Calories
 */
const calculateTDEE = (
  bmr,
  activityLevel
) => {

  const multiplier =
    ACTIVITY_MULTIPLIERS[activityLevel];

  if (!multiplier) {
    return null;
  }

  return Math.round(
    bmr * multiplier
  );
};


/**
 * Goal-based calorie and macro calculation
 */
const calculateGoalCalories = (
  tdee,
  goal,
  weightKg
) => {

  const adjustment =
    GOAL_ADJUSTMENTS[goal];

  if (!adjustment) {
    return null;
  }

  const dailyCalories = Math.round(
    tdee *
    adjustment.calorieMultiplier
  );


  /*
   * Protein
   */
  const proteinGrams =
    Math.round(
      weightKg *
      adjustment.proteinPerKg
    );


  const proteinCalories =
    proteinGrams * 4;


  /*
   * Fat = 25% of calories
   */
  const fatCalories =
    Math.round(
      dailyCalories * 0.25
    );

  const fatGrams =
    Math.round(
      fatCalories / 9
    );


  /*
   * Remaining calories → carbohydrates
   */
  const carbCalories =
    dailyCalories -
    proteinCalories -
    fatCalories;

  const carbGrams =
    Math.max(
      0,
      Math.round(
        carbCalories / 4
      )
    );


  return {
    dailyCalories,
    protein: proteinGrams,
    fat: fatGrams,
    carbs: carbGrams,
  };
};


module.exports = {
  ACTIVITY_MULTIPLIERS,
  GOAL_ADJUSTMENTS,
  calculateBMI,
  getBMICategory,
  calculateBMR,
  calculateTDEE,
  calculateGoalCalories,
};
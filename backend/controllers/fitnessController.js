const asyncHandler = require('../utils/asyncHandler');

const User = require('../models/User');
const FitnessProgress = require('../models/FitnessProgress');

const {
  ACTIVITY_MULTIPLIERS,
  GOAL_ADJUSTMENTS,
  calculateBMI,
  getBMICategory,
  calculateBMR,
  calculateTDEE,
  calculateGoalCalories,
} = require('../utils/fitnessCalculators');


// @desc    Calculate and save complete fitness metrics
// @route   POST /api/fitness/calculate
// @access  Private

const calculate = asyncHandler(
  async (req, res) => {

    /*
     * IMPORTANT:
     * Never trust memberId from frontend.
     * req.user comes from JWT authentication.
     */

    const user =
      await User.findById(req.user._id);

    if (!user) {

      return res.status(404).json({
        success: false,
        message: 'User not found',
      });

    }


    const {
      weight,
      height,
      activityLevel,
      goal,
    } = req.body;


    const errors = [];


    const numWeight =
      Number(weight);

    const numHeight =
      Number(height);


    /*
     * Validate weight
     */

    if (
      !weight ||
      Number.isNaN(numWeight) ||
      numWeight <= 0 ||
      numWeight > 400
    ) {

      errors.push(
        'Weight must be between 1 and 400 kg'
      );

    }


    /*
     * Validate height
     */

    if (
      !height ||
      Number.isNaN(numHeight) ||
      numHeight <= 0 ||
      numHeight > 260
    ) {

      errors.push(
        'Height must be between 1 and 260 cm'
      );

    }


    /*
     * Age comes from the authenticated
     * user's profile.
     */

    if (
      !user.age ||
      user.age < 10 ||
      user.age > 100
    ) {

      errors.push(
        'Please complete your age in your profile'
      );

    }


    /*
     * Gender comes from the authenticated
     * user's profile.
     */

    if (
      !user.gender ||
      !['male', 'female'].includes(user.gender)
    ) {

      errors.push(
        'Please select male or female in your profile'
      );

    }


    /*
     * Activity validation
     */

    if (
      !activityLevel ||
      !ACTIVITY_MULTIPLIERS[activityLevel]
    ) {

      errors.push(
        `Activity level must be one of: ${Object.keys(
          ACTIVITY_MULTIPLIERS
        ).join(', ')}`
      );

    }


    /*
     * Goal validation
     */

    if (
      !goal ||
      !GOAL_ADJUSTMENTS[goal]
    ) {

      errors.push(
        `Goal must be one of: ${Object.keys(
          GOAL_ADJUSTMENTS
        ).join(', ')}`
      );

    }


    if (errors.length > 0) {

      return res.status(422).json({
        success: false,
        message: 'Invalid fitness information',
        errors,
      });

    }


    /*
     * ==========================================
     * CALCULATIONS
     * ==========================================
     */

    const bmi =
      calculateBMI(
        numWeight,
        numHeight
      );


    const bmiCategory =
      getBMICategory(bmi);


    const bmr =
      calculateBMR(
        numWeight,
        numHeight,
        user.age,
        user.gender
      );


    const maintenanceCalories =
      calculateTDEE(
        bmr,
        activityLevel
      );


    const targets =
      calculateGoalCalories(
        maintenanceCalories,
        goal,
        numWeight
      );


    if (!targets) {

      return res.status(422).json({
        success: false,
        message:
          'Unable to calculate calorie targets',
      });

    }


    /*
     * ==========================================
     * SAVE LATEST VALUES TO USER
     * ==========================================
     */

    user.height =
      numHeight;

    user.weight =
      numWeight;

    user.activityLevel =
      activityLevel;

    user.fitnessGoal =
      goal;


    await user.save();


    /*
     * ==========================================
     * CREATE FITNESS HISTORY
     * ==========================================
     */

    const progress =
      await FitnessProgress.create({

        user: user._id,

        height: numHeight,

        weight: numWeight,

        activityLevel,

        bmi,

        bmiCategory,

        bmr,

        maintenanceCalories,

        goal,

        targetCalories:
          targets.dailyCalories,

        protein:
          targets.protein,

        carbs:
          targets.carbs,

        fat:
          targets.fat,

      });


    /*
     * ==========================================
     * RESPONSE
     * ==========================================
     */

    res.status(200).json({

      success: true,

      message:
        'Fitness data calculated and saved successfully.',

      result: {

        bmi,

        bmiCategory,

        bmr,

        tdee:
          maintenanceCalories,

        maintenanceCalories,

        goal,

        activityLevel,

        targets: {

          dailyCalories:
            targets.dailyCalories,

          protein:
            targets.protein,

          carbs:
            targets.carbs,

          fat:
            targets.fat,

        },

      },

      progress,

    });

  }
);


// @desc    Get fitness history
// @route   GET /api/fitness/history
// @access  Private

const getHistory = asyncHandler(
  async (req, res) => {

    const history =
      await FitnessProgress
        .find({
          user: req.user._id,
        })
        .sort({
          createdAt: -1,
        })
        .limit(50);


    res.status(200).json({

      success: true,

      history,

    });

  }
);


// @desc    Get latest fitness metrics
// @route   GET /api/fitness/latest
// @access  Private

const getLatest = asyncHandler(
  async (req, res) => {

    const latest =
      await FitnessProgress
        .findOne({
          user: req.user._id,
        })
        .sort({
          createdAt: -1,
        });


    if (!latest) {

      return res.status(404).json({

        success: false,

        message:
          'No fitness data found',

      });

    }


    res.status(200).json({

      success: true,

      fitness: latest,

    });

  }
);


module.exports = {
  calculate,
  getHistory,
  getLatest,
};
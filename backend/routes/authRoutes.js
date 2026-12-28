const express = require('express');
const { body } = require('express-validator');
const { registerUser, loginUser, logoutUser, getMe } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const validateRequest = require('../middleware/validateRequest');

const router = express.Router();

router.post(
  '/register',
  [
    body('name').trim().isLength({ min: 2, max: 60 }).withMessage('Use 2 to 60 characters for your name'),
    body('age').optional().isInt({ min: 10, max: 100 }).withMessage('Enter a whole age from 10 to 100'),
    body('email').isString().trim().toLowerCase().isEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  ],
  validateRequest,
  registerUser
);

router.post(
  '/login',
  [
    body('email').isString().trim().toLowerCase().isEmail().withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  validateRequest,
  loginUser
);

router.post('/logout', logoutUser);
router.get('/me', protect, getMe);

module.exports = router;

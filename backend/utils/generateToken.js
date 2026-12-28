const jwt = require('jsonwebtoken');

/**
 * Signs a JWT for a given user id.
 * @param {string} id - Mongo ObjectId of the user
 * @returns {string} signed JWT
 */
const generateToken = (id, sessionVersion = 0) => {
  return jwt.sign({ id, sessionVersion }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '7d',
  });
};

module.exports = generateToken;

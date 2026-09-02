/**
 * Wraps an async route handler and forwards any thrown error to Express'
 * error-handling middleware, removing the need for repetitive try/catch blocks.
 */
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

module.exports = asyncHandler;

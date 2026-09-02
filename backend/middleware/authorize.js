/**
 * Reusable role-based authorization middleware.
 * Must run after `protect` so req.user is available.
 *
 * Usage:
 *   authorize('admin')
 *   authorize('admin', 'trainer')
 *
 * The backend is the sole source of truth for role checks — the frontend's
 * copy of the role is for UI convenience only and is never trusted here.
 */
const authorize = (...roles) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Not authorized, no user context' });
  }
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      message: `Role '${req.user.role}' is not permitted to perform this action`,
    });
  }
  next();
};

module.exports = { authorize };

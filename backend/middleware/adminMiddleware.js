/**
 * Restricts access to users whose role is 'admin'.
 * Must run after the `protect` middleware so req.user is available.
 *
 * Kept as a thin wrapper around authorize() for backward compatibility
 * with existing route imports -- prefer authorize('admin', ...) directly
 * in new code.
 */
const { authorize } = require('./authorize');

const admin = authorize('admin');

module.exports = { admin };

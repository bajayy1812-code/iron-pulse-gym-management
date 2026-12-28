const express = require('express');
const rateLimit = require('express-rate-limit');
const createMailer = require('../utils/mailer');
const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const { body } = require('express-validator');
const validate = require('../middleware/validateRequest');
const wrap = require('../utils/asyncHandler');
const User = require('../models/User');

const router = express.Router();
const limit = rateLimit({ windowMs: 900000, max: 10, message: { message: 'Please try again in 15 minutes.' } });
const digest = value => crypto.createHash('sha256').update(value).digest('hex');
const { MAIL_FROM, CONTACT_EMAIL } = process.env;
const mail = createMailer(process.env);
function publicOrigin() {
  for (const value of [process.env.PUBLIC_URL, process.env.RENDER_EXTERNAL_URL]) {
    if (!value) continue;
    try {
      const url = new URL(value);
      if (url.protocol === 'https:' && !url.username && !url.password) return url.origin;
    } catch { /* Ignore invalid deployment settings. */ }
  }
}
const origin = publicOrigin();
router.get('/email-options', (req, res) => {
  res.set('Cache-Control', 'no-store').json({
    recovery: Boolean(mail && origin),
    contact: Boolean(mail && CONTACT_EMAIL),
  });
});
const email = () => body('email').isString().trim().isLength({ max: 254 }).isEmail();
const unavailable = res => res.status(503).json({ message: 'Email is unavailable. Please contact the front desk.' });

router.post('/contact', limit, email(), body('name').isString().trim().isLength({ min: 1, max: 100 }),
  body('message').isString().trim().isLength({ min: 1, max: 3000 }), validate, wrap(async (req, res) => {
    if (!mail || !CONTACT_EMAIL) return unavailable(res);
    const { name, email, message } = req.body;
    try {
      const result = await mail.sendMail({ from: MAIL_FROM, to: CONTACT_EMAIL, replyTo: email,
        subject: 'Iron Pulse website inquiry', text: [name, email, message].join('\n') });
      if (!result.accepted.length) return unavailable(res);
      res.json({ success: true });
    } catch {
      unavailable(res);
    }
  }));

router.post('/forgot-password', limit, email(), validate, wrap(async (req, res) => {
  if (!mail || !origin) return unavailable(res);
  const user = await User.findOne({ email: req.body.email, isActive: { $ne: false } }).select('email');
  // Identical response for all addresses. Never report delivery to the requester.
  res.status(202).json({ success: true });
  if (!user) return;
  const token = crypto.randomBytes(32).toString('hex');
  try {
    const url = new URL('/login.html', origin);
    url.hash = 'reset=' + token;
    await User.updateOne({ _id: user._id }, { resetDigest: digest(token), resetUntil: new Date(Date.now() + 900000) });
    await mail.sendMail({ from: MAIL_FROM, to: user.email, subject: 'Reset your Iron Pulse password',
      text: 'Use this link within 15 minutes to choose a new password. Ignore this email if you did not request it.\n' + url.href });
  } catch {
    await User.updateOne({ _id: user._id, resetDigest: digest(token) },
      { $unset: { resetDigest: 1, resetUntil: 1 } }).catch(() => {});
    console.error('Password reset delivery failed. Check mail and database settings.');
  }
}));

router.post('/reset-password', limit, body('token').isString().matches(/^[a-f0-9]{64}$/),
  body('password').isString().isLength({ min: 6 }), validate, wrap(async (req, res) => {
    const password = await bcrypt.hash(req.body.password, 10);
    const user = await User.findOneAndUpdate({
      resetDigest: digest(req.body.token), resetUntil: { $gt: new Date() }, isActive: { $ne: false },
    }, {
      $set: { password }, $inc: { sessionVersion: 1 }, $unset: { resetDigest: 1, resetUntil: 1 },
    });
    if (!user) return res.status(400).json({ message: 'This link is invalid or expired. Request a new link.' });
    res.clearCookie('token');
    res.json({ success: true });
  }));

module.exports = router;

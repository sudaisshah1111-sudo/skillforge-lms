const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { enqueueEmail } = require('../utils/emailQueue');
const { passwordReset } = require('../utils/emailTemplates');

const RESET_MINUTES = 30;

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN });

const hashToken = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');


const userResponse = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  isApproved: user.isApproved,
  avatar: user.avatar,
});

exports.register = asyncHandler(async (req, res) => {
  const { name, email, password, role } = req.body;

  if (!name || !email || !password) throw new AppError('Name, email and password are required.', 400);

  
  const safeRole = role === 'instructor' ? 'instructor' : 'student';

  const user = await User.create({
    name,
    email,
    password,
    role: safeRole,
   
    isApproved: safeRole === 'student',
  });

  res.status(201).json({
    success: true,
    message:
      safeRole === 'instructor'
        ? 'Registered. Your instructor account must be approved by an admin before you can publish courses.'
        : 'Registered successfully.',
    token: signToken(user._id),
    user: userResponse(user),
  });
});


exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) throw new AppError('Email and password are required.', 400);

  const user = await User.findOne({ email }).select('+password');
 
  if (!user || !(await user.matchPassword(password))) {
    throw new AppError('Invalid email or password.', 401);
  }
  if (user.isActive === false) throw new AppError('Your account has been suspended.', 403);

  res.json({ success: true, token: signToken(user._id), user: userResponse(user) });
});


exports.getMe = asyncHandler(async (req, res) => {
  res.json({ success: true, user: userResponse(req.user) });
});


exports.updateProfile = asyncHandler(async (req, res) => {
  const { name, avatar } = req.body;
  if (name !== undefined) req.user.name = name;
  if (avatar !== undefined) req.user.avatar = avatar;
  await req.user.save();
  res.json({ success: true, user: userResponse(req.user) });
});


exports.forgotPassword = asyncHandler(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!email) throw new AppError('Email is required.', 400);

  const user = await User.findOne({ email, isActive: { $ne: false } });
  if (user) {
    
    const rawToken = crypto.randomBytes(32).toString('hex');
    user.resetPasswordToken = hashToken(rawToken);
    user.resetPasswordExpires = new Date(Date.now() + RESET_MINUTES * 60 * 1000);
    await user.save();

    const base = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');
    await enqueueEmail({
      to: user.email,
      ...passwordReset({ name: user.name, url: `${base}/reset-password/${rawToken}`, minutes: RESET_MINUTES }),
    });
  }

  
  res.json({ success: true, message: 'If an account exists for that email, a password reset link has been sent.' });
});

// POST /api/auth/reset-password/:token   body: { password }
exports.resetPassword = asyncHandler(async (req, res) => {
  const password = String(req.body.password || '');
  if (password.length < 6) throw new AppError('Password must be at least 6 characters.', 400);

  const user = await User.findOne({
    resetPasswordToken: hashToken(req.params.token),
    resetPasswordExpires: { $gt: new Date() },
  }).select('+resetPasswordToken +resetPasswordExpires');
  if (!user) throw new AppError('This reset link is invalid or has expired.', 400);

  user.password = password; // hashed by the pre-save hook
  user.resetPasswordToken = undefined; // the link works only once
  user.resetPasswordExpires = undefined;
  await user.save();

  res.json({ success: true, message: 'Password updated. You can now log in.' });
});
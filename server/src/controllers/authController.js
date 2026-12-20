const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN });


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
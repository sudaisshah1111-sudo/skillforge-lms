const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');


exports.listUsers = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.role) filter.role = req.query.role;
  if (req.query.approved) filter.isApproved = req.query.approved === 'true';
  const users = await User.find(filter).sort('-createdAt');
  res.json({ success: true, count: users.length, users });
});



exports.approveInstructor = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user || user.role !== 'instructor') throw new AppError('Instructor not found.', 404);
  user.isApproved = true;
  await user.save();
  res.json({ success: true, message: 'Instructor approved.', user });
});
const Notification = require('../models/Notification');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const unreadCountOf = (userId) => Notification.countDocuments({ user: userId, read: false });


exports.listNotifications = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 50);

  
  const filter = { user: req.user._id };
  if (req.query.unread === 'true') filter.read = false;

  const [total, notifications, unreadCount] = await Promise.all([
    Notification.countDocuments(filter),
    Notification.find(filter)
      .sort('-createdAt')
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    unreadCountOf(req.user._id),
  ]);

  res.json({
    success: true,
    notifications,
    unreadCount,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});


exports.getUnreadCount = asyncHandler(async (req, res) => {
  res.json({ success: true, unreadCount: await unreadCountOf(req.user._id) });
});


exports.markRead = asyncHandler(async (req, res) => {
  const n = await Notification.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { read: true, readAt: new Date() },
    { returnDocument: 'after' }
  );
  if (!n) throw new AppError('Notification not found.', 404);
  res.json({ success: true, notification: n, unreadCount: await unreadCountOf(req.user._id) });
});


exports.markAllRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ user: req.user._id, read: false }, { read: true, readAt: new Date() });
  res.json({ success: true, unreadCount: 0 });
});


exports.deleteNotification = asyncHandler(async (req, res) => {
  const n = await Notification.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!n) throw new AppError('Notification not found.', 404);
  res.json({ success: true, message: 'Notification deleted.', unreadCount: await unreadCountOf(req.user._id) });
});
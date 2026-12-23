const User = require('../models/User');
const Course = require('../models/Course');
const Lesson = require('../models/Lesson');
const Enrollment = require('../models/Enrollment');
const EmailJob = require('../models/EmailJob');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { notifyInstructorApproved, notifyUser } = require('../utils/notificationService');

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const paging = (req, defaultLimit = 50) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || defaultLimit, 1), 100);
  return { page, limit };
};

// GET /api/admin/users?role=&approved=&active=&search=&page=&limit=
exports.listUsers = asyncHandler(async (req, res) => {
  const { page, limit } = paging(req);
  const filter = {};
  if (['student', 'instructor', 'admin'].includes(req.query.role)) filter.role = req.query.role;
  if (req.query.approved) filter.isApproved = req.query.approved === 'true';
  if (req.query.active === 'false') filter.isActive = false;
  if (req.query.active === 'true') filter.isActive = { $ne: false };
  if (req.query.search) {
    const rx = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
    filter.$or = [{ name: rx }, { email: rx }];
  }

  const [total, users] = await Promise.all([
    User.countDocuments(filter),
    User.find(filter)
      .sort('-createdAt')
      .skip((page - 1) * limit)
      .limit(limit),
  ]);

  res.json({
    success: true,
    count: users.length,
    users,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

// PATCH /api/admin/instructors/:id/approve
exports.approveInstructor = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user || user.role !== 'instructor') throw new AppError('Instructor not found.', 404);

  const wasApproved = user.isApproved;
  user.isApproved = true;
  await user.save();
  if (!wasApproved) await notifyInstructorApproved(user);

  res.json({ success: true, message: 'Instructor approved.', user });
});

// PATCH /api/admin/users/:id/status   body: { isActive: true | false }
exports.setUserStatus = asyncHandler(async (req, res) => {
  if (typeof req.body.isActive !== 'boolean') throw new AppError('isActive must be true or false.', 400);
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('User not found.', 404);
  if (user.role === 'admin') throw new AppError('Admin accounts cannot be suspended here.', 403);

  user.isActive = req.body.isActive;
  await user.save();
  res.json({
    success: true,
    message: user.isActive ? 'User activated.' : 'User suspended.',
    user: { id: user._id, name: user.name, email: user.email, role: user.role, isActive: user.isActive },
  });
});

// GET /api/admin/courses?status=&search=&page=&limit=
exports.listCourses = asyncHandler(async (req, res) => {
  const { page, limit } = paging(req, 20);
  const filter = {};
  if (['draft', 'published', 'archived'].includes(req.query.status)) filter.status = req.query.status;
  if (req.query.search) filter.title = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');

  const [total, courses] = await Promise.all([
    Course.countDocuments(filter),
    Course.find(filter)
      .sort('-createdAt')
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('instructor', 'name email')
      .lean(),
  ]);

  const rows = await Enrollment.aggregate([
    { $match: { course: { $in: courses.map((c) => c._id) } } },
    { $group: { _id: '$course', count: { $sum: 1 } } },
  ]);
  const counts = Object.fromEntries(rows.map((r) => [String(r._id), r.count]));

  res.json({
    success: true,
    count: courses.length,
    courses: courses.map((c) => ({ ...c, studentCount: counts[String(c._id)] || 0 })),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

// PATCH /api/admin/courses/:id/status   body: { status: "draft" | "published" | "archived" }
exports.setCourseStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!['draft', 'published', 'archived'].includes(status)) {
    throw new AppError('Status must be draft, published or archived.', 400);
  }
  const course = await Course.findById(req.params.id).populate('instructor', 'isApproved');
  if (!course) throw new AppError('Course not found.', 404);

  if (status === 'published') {
    if (!course.instructor || !course.instructor.isApproved) {
      throw new AppError('The instructor of this course is not approved.', 400);
    }
    if ((await Lesson.countDocuments({ course: course._id })) === 0) {
      throw new AppError('A course needs at least one lesson to be published.', 400);
    }
  }

  const previous = course.status;
  course.status = status;
  await course.save();

  if (course.instructor && previous !== status) {
    await notifyUser(course.instructor._id, {
      type: 'course_status',
      title: 'Course status changed',
      message: `An administrator changed "${course.title}" from ${previous} to ${status}.`,
      link: '/instructor/dashboard',
    });
  }

  res.json({ success: true, message: 'Course status updated.', course: { _id: course._id, title: course.title, status } });
});

// GET /api/admin/emails?status=&limit=   (the email log; message bodies are never shown)
exports.listEmails = asyncHandler(async (req, res) => {
  const filter = {};
  if (['pending', 'processing', 'sent', 'failed'].includes(req.query.status)) filter.status = req.query.status;
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 100);

  const [emails, rows] = await Promise.all([
    EmailJob.find(filter).select('-text -html').sort('-createdAt').limit(limit).lean(),
    EmailJob.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
  ]);
  const counts = { pending: 0, processing: 0, sent: 0, failed: 0, ...Object.fromEntries(rows.map((r) => [r._id, r.count])) };

  res.json({ success: true, counts, count: emails.length, emails });
});
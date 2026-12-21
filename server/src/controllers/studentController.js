const Course = require('../models/Course');
const Lesson = require('../models/Lesson');
const Enrollment = require('../models/Enrollment');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');


exports.enroll = asyncHandler(async (req, res) => {
 
  const course = await Course.findOne({ _id: req.params.id, status: 'published' });
  if (!course) throw new AppError('Course not found.', 404);

 
  const existing = await Enrollment.findOne({ student: req.user._id, course: course._id });
  if (existing) throw new AppError('You are already enrolled in this course.', 409);

  const enrollment = await Enrollment.create({ student: req.user._id, course: course._id });
  res.status(201).json({ success: true, message: 'Enrolled successfully.', enrollment });
});


exports.unenroll = asyncHandler(async (req, res) => {
  const enrollment = await Enrollment.findOneAndDelete({
    student: req.user._id,
    course: req.params.id,
  });
  if (!enrollment) throw new AppError('You are not enrolled in this course.', 404);
  res.json({ success: true, message: 'Unenrolled successfully.' });
});


exports.getMyCourses = asyncHandler(async (req, res) => {
  const enrollments = await Enrollment.find({ student: req.user._id })
    .sort('-createdAt')
    .populate({
      path: 'course',
      populate: { path: 'instructor', select: 'name avatar' },
    })
    .lean();


  const valid = enrollments.filter((e) => e.course);
  const ids = valid.map((e) => e.course._id);

  const rows = await Lesson.aggregate([
    { $match: { course: { $in: ids } } },
    { $group: { _id: '$course', count: { $sum: 1 } } },
  ]);
  const totals = Object.fromEntries(rows.map((r) => [r._id.toString(), r.count]));

  const courses = valid.map((e) => ({
    enrollmentId: e._id,
    enrolledAt: e.createdAt,
    course: e.course,
    totalLessons: totals[e.course._id.toString()] || 0,
    completedLessons: 0, 
    progress: 0, 
  }));

  res.json({ success: true, count: courses.length, courses });
});
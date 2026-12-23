const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const LessonProgress = require('../models/LessonProgress');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { loadCourseState } = require('../utils/progressService');
const { notifyEnrollment } = require('../utils/notificationService');

// POST /api/student/courses/:id/enroll
exports.enroll = asyncHandler(async (req, res) => {
  // Only published courses can be joined
  const course = await Course.findOne({ _id: req.params.id, status: 'published' });
  if (!course) throw new AppError('Course not found.', 404);

  // Friendly duplicate check (the unique index is the safety net for race conditions)
  const existing = await Enrollment.findOne({ student: req.user._id, course: course._id });
  if (existing) throw new AppError('You are already enrolled in this course.', 409);

  const enrollment = await Enrollment.create({ student: req.user._id, course: course._id });

  // Bell for student and instructor, plus a queued email for the student
  await notifyEnrollment({ student: req.user, course });

  res.status(201).json({ success: true, message: 'Enrolled successfully.', enrollment });
});

// DELETE /api/student/courses/:id/enroll
exports.unenroll = asyncHandler(async (req, res) => {
  const enrollment = await Enrollment.findOneAndDelete({
    student: req.user._id,
    course: req.params.id,
  });
  if (!enrollment) throw new AppError('You are not enrolled in this course.', 404);

  // Leaving a course also clears this student's progress in it
  await LessonProgress.deleteMany({ student: req.user._id, course: req.params.id });

  res.json({ success: true, message: 'Unenrolled successfully.' });
});

// GET /api/student/my-courses
exports.getMyCourses = asyncHandler(async (req, res) => {
  const enrollments = await Enrollment.find({ student: req.user._id })
    .sort('-createdAt')
    .populate({
      path: 'course',
      populate: { path: 'instructor', select: 'name avatar' },
    })
    .lean();

  // Skip enrollments whose course was deleted
  const valid = enrollments.filter((e) => e.course);

  const courses = await Promise.all(
    valid.map(async (e) => {
      const state = await loadCourseState(req.user._id, e.course._id);
      return {
        enrollmentId: e._id,
        enrolledAt: e.createdAt,
        course: e.course,
        lastLesson: e.lastLesson,
        totalLessons: state.total,
        completedLessons: state.completed,
        progress: state.percent,
      };
    })
  );

  res.json({ success: true, count: courses.length, courses });
});
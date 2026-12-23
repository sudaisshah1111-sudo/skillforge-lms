const Course = require('../models/Course');
const Lesson = require('../models/Lesson');
const User = require('../models/User');
const Enrollment = require('../models/Enrollment');
const LessonProgress = require('../models/LessonProgress');
const Certificate = require('../models/Certificate');
const Attempt = require('../models/Attempt');
const Submission = require('../models/Submission');
const asyncHandler = require('../utils/asyncHandler');
const { getOwnedCourse } = require('../utils/ownership');
const { calculateProgress } = require('../utils/progress');
const { percentage, averageOf } = require('../utils/dashboardLogic');


const toMap = (rows, field = 'count') => Object.fromEntries(rows.map((r) => [String(r._id), r[field]]));
const sumOf = (map) => Object.values(map).reduce((a, b) => a + b, 0);


exports.instructorDashboard = asyncHandler(async (req, res) => {
  const courses = await Course.find({ instructor: req.user._id }).select('title status').sort('-createdAt').lean();
  const ids = courses.map((c) => c._id);

  const [enrollRows, studentIds, certRows, quizRows, pendingRows, recentPending] = await Promise.all([
    Enrollment.aggregate([{ $match: { course: { $in: ids } } }, { $group: { _id: '$course', count: { $sum: 1 } } }]),
    Enrollment.distinct('student', { course: { $in: ids } }),
    Certificate.aggregate([
      { $match: { course: { $in: ids }, status: 'valid' } },
      { $group: { _id: '$course', count: { $sum: 1 } } },
    ]),
    Attempt.aggregate([
      { $match: { course: { $in: ids }, status: 'submitted' } },
      { $group: { _id: '$course', total: { $sum: '$score' }, count: { $sum: 1 } } },
    ]),
    Submission.aggregate([
      { $match: { course: { $in: ids }, status: 'submitted' } },
      { $group: { _id: '$course', count: { $sum: 1 } } },
    ]),
  
    Submission.find({ course: { $in: ids }, status: 'submitted' })
      .select('-storedName')
      .sort('submittedAt')
      .limit(5)
      .populate('student', 'name')
      .populate('assignment', 'title')
      .populate('course', 'title')
      .lean(),
  ]);

  const enrolled = toMap(enrollRows);
  const completed = toMap(certRows);
  const pending = toMap(pendingRows);
  const quizByCourse = Object.fromEntries(quizRows.map((r) => [String(r._id), r]));

  const totalEnrollments = sumOf(enrolled);
  const completedEnrollments = sumOf(completed);
  const quizSum = quizRows.reduce((a, r) => a + r.total, 0);
  const quizCount = quizRows.reduce((a, r) => a + r.count, 0);

  const perCourse = courses.map((c) => {
    const key = String(c._id);
    const q = quizByCourse[key];
    return {
      courseId: c._id,
      title: c.title,
      status: c.status,
      enrolled: enrolled[key] || 0,
      completed: completed[key] || 0,
      completionRate: percentage(completed[key] || 0, enrolled[key] || 0),
      averageQuizScore: q ? averageOf(q.total, q.count) : null,
      pendingSubmissions: pending[key] || 0,
    };
  });

  res.json({
    success: true,
    stats: {
      courses: courses.length,
      publishedCourses: courses.filter((c) => c.status === 'published').length,
      enrolledStudents: studentIds.length,
      totalEnrollments,
      completedEnrollments,
      completionRate: percentage(completedEnrollments, totalEnrollments),
      averageQuizScore: averageOf(quizSum, quizCount),
      pendingSubmissions: sumOf(pending),
    },
    courses: perCourse,
    recentPending,
  });
});


exports.courseStudents = asyncHandler(async (req, res) => {
  const course = await getOwnedCourse(req.params.courseId, req.user);

  const [totalLessons, enrollments, progressRows, certs] = await Promise.all([
    Lesson.countDocuments({ course: course._id }),
    Enrollment.find({ course: course._id }).sort('-createdAt').populate('student', 'name email').lean(),
    LessonProgress.aggregate([{ $match: { course: course._id } }, { $group: { _id: '$student', count: { $sum: 1 } } }]),
    Certificate.find({ course: course._id, status: 'valid' }).select('student').lean(),
  ]);

  const done = toMap(progressRows);
  const certified = new Set(certs.map((c) => String(c.student)));

  const students = enrollments
    .filter((e) => e.student)
    .map((e) => {
      const key = String(e.student._id);
      const completedLessons = Math.min(done[key] || 0, totalLessons);
      return {
        studentId: e.student._id,
        name: e.student.name,
        email: e.student.email,
        enrolledAt: e.createdAt,
        completedLessons,
        totalLessons,
        progress: calculateProgress(completedLessons, totalLessons),
        certified: certified.has(key),
      };
    });

  res.json({ success: true, course: { _id: course._id, title: course.title }, count: students.length, students });
});


exports.adminStats = asyncHandler(async (req, res) => {
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [roleRows, pendingInstructors, suspended, newUsers, courseRows, enrollTotal, enrollWeek, certRows, quizAttempts, subTotal, subPending, topCourses] =
    await Promise.all([
      User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
      User.countDocuments({ role: 'instructor', isApproved: false }),
      User.countDocuments({ isActive: false }),
      User.countDocuments({ createdAt: { $gte: weekAgo } }),
      Course.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Enrollment.countDocuments(),
      Enrollment.countDocuments({ createdAt: { $gte: weekAgo } }),
      Certificate.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Attempt.countDocuments({ status: 'submitted' }),
      Submission.countDocuments(),
      Submission.countDocuments({ status: 'submitted' }),
      Enrollment.aggregate([
        { $group: { _id: '$course', enrollments: { $sum: 1 } } },
        { $sort: { enrollments: -1 } },
        { $limit: 5 },
        { $lookup: { from: Course.collection.name, localField: '_id', foreignField: '_id', as: 'course' } },
        { $unwind: '$course' },
        { $project: { _id: 0, courseId: '$_id', title: '$course.title', enrollments: 1 } },
      ]),
    ]);

  const roles = toMap(roleRows);
  const courseCounts = toMap(courseRows);
  const certCounts = toMap(certRows);

  res.json({
    success: true,
    stats: {
      users: {
        total: sumOf(roles),
        students: roles.student || 0,
        instructors: roles.instructor || 0,
        admins: roles.admin || 0,
        pendingInstructors,
        suspended,
        newLast7Days: newUsers,
      },
      courses: {
        total: sumOf(courseCounts),
        published: courseCounts.published || 0,
        draft: courseCounts.draft || 0,
        archived: courseCounts.archived || 0,
      },
      enrollments: { total: enrollTotal, last7Days: enrollWeek },
      certificates: {
        total: sumOf(certCounts),
        valid: certCounts.valid || 0,
        revoked: certCounts.revoked || 0,
      },
      quizAttempts,
      submissions: { total: subTotal, pendingGrading: subPending },
      topCourses,
    },
  });
});
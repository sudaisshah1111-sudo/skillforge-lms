const Course = require('../models/Course');
const Module = require('../models/Module');
const Lesson = require('../models/Lesson');
const Enrollment = require('../models/Enrollment');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');

const LEVELS = ['beginner', 'intermediate', 'advanced'];


const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');


const SORTS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  title: { title: 1 },
};

// Counts documents per course id, e.g. lessons per course. Returns { courseId: count }
const countByCourse = async (Model, courseIds) => {
  const rows = await Model.aggregate([
    { $match: { course: { $in: courseIds } } },
    { $group: { _id: '$course', count: { $sum: 1 } } },
  ]);
  return Object.fromEntries(rows.map((r) => [r._id.toString(), r.count]));
};


exports.getCatalog = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 9, 1), 50);

  const filter = { status: 'published' };

  if (req.query.category) {
    filter.category = new RegExp(`^${escapeRegex(String(req.query.category).trim())}$`, 'i');
  }
  if (req.query.level && LEVELS.includes(req.query.level)) {
    filter.level = req.query.level;
  }
  if (req.query.search) {
    const rx = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
    filter.$or = [{ title: rx }, { description: rx }];
  }

  const sort = SORTS[req.query.sort] || SORTS.newest;

  const [total, courses] = await Promise.all([
    Course.countDocuments(filter),
    Course.find(filter)
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('instructor', 'name avatar')
      .lean(),
  ]);


  const ids = courses.map((c) => c._id);
  const [lessonCounts, studentCounts] = await Promise.all([
    countByCourse(Lesson, ids),
    countByCourse(Enrollment, ids),
  ]);
  const cards = courses.map((c) => ({
    ...c,
    lessonCount: lessonCounts[c._id.toString()] || 0,
    studentCount: studentCounts[c._id.toString()] || 0,
  }));

  res.json({
    success: true,
    courses: cards,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});


exports.getCategories = asyncHandler(async (req, res) => {
  const categories = await Course.distinct('category', { status: 'published' });
  res.json({ success: true, categories: categories.sort() });
});


exports.getCourseDetails = asyncHandler(async (req, res) => {
  const course = await Course.findOne({ _id: req.params.id, status: 'published' })
    .populate('instructor', 'name avatar')
    .lean();
  if (!course) throw new AppError('Course not found.', 404);

  const modules = await Module.find({ course: course._id }).sort('order').lean();
  
  const lessons = await Lesson.find({ course: course._id })
    .sort('order')
    .select('title type order module')
    .lean();

  const syllabus = modules.map((m) => ({
    _id: m._id,
    title: m.title,
    order: m.order,
    lessons: lessons.filter((l) => l.module.toString() === m._id.toString()),
  }));

  const studentCount = await Enrollment.countDocuments({ course: course._id });

  let isEnrolled = false;
  if (req.user && req.user.role === 'student') {
    isEnrolled = !!(await Enrollment.exists({ student: req.user._id, course: course._id }));
  }

  res.json({
    success: true,
    course,
    syllabus,
    lessonCount: lessons.length,
    studentCount,
    isEnrolled,
  });
});
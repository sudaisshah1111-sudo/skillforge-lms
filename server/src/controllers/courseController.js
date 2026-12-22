const Course = require('../models/Course');
const Module = require('../models/Module');
const Lesson = require('../models/Lesson');
const Enrollment = require('../models/Enrollment');
const LessonProgress = require('../models/LessonProgress');
const Quiz = require('../models/Quiz');
const Attempt = require('../models/Attempt');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const Certificate = require('../models/Certificate');
const { removeStored } = require('../utils/fileStorage');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { getOwnedCourse } = require('../utils/ownership');


exports.createCourse = asyncHandler(async (req, res) => {
  const { title, description, category, level, thumbnail, sequentialUnlock } = req.body;

  const course = await Course.create({
    title,
    description,
    category,
    level,
    thumbnail,
    sequentialUnlock,
    instructor: req.user._id,
  });
  res.status(201).json({ success: true, course });
});


exports.getMyCourses = asyncHandler(async (req, res) => {
  const filter = { instructor: req.user._id };
  if (req.query.status) filter.status = req.query.status;
  const courses = await Course.find(filter).sort('-createdAt');
  res.json({ success: true, count: courses.length, courses });
});


exports.getMyCourse = asyncHandler(async (req, res) => {
  const course = await getOwnedCourse(req.params.id, req.user);
  const modules = await Module.find({ course: course._id }).sort('order').lean();
  const lessons = await Lesson.find({ course: course._id }).sort('order').lean();

  const syllabus = modules.map((m) => ({
    ...m,
    lessons: lessons.filter((l) => l.module.toString() === m._id.toString()),
  }));

  res.json({ success: true, course, syllabus });
});

exports.updateCourse = asyncHandler(async (req, res) => {
  const course = await getOwnedCourse(req.params.id, req.user);
  
  const allowed = ['title', 'description', 'category', 'level', 'thumbnail', 'sequentialUnlock'];
  allowed.forEach((f) => {
    if (req.body[f] !== undefined) course[f] = req.body[f];
  });
  await course.save();
  res.json({ success: true, course });
});


exports.publishCourse = asyncHandler(async (req, res) => {

  if (!req.user.isApproved) {
    throw new AppError('Your instructor account is not approved yet.', 403);
  }
  const course = await getOwnedCourse(req.params.id, req.user);

  const lessonCount = await Lesson.countDocuments({ course: course._id });
  if (lessonCount === 0) throw new AppError('Add at least one lesson before publishing.', 400);

  course.status = 'published';
  await course.save();
  res.json({ success: true, message: 'Course published.', course });
});


exports.unpublishCourse = asyncHandler(async (req, res) => {
  const course = await getOwnedCourse(req.params.id, req.user);
  course.status = 'draft';
  await course.save();
  res.json({ success: true, message: 'Course moved to draft.', course });
});


exports.archiveCourse = asyncHandler(async (req, res) => {
  const course = await getOwnedCourse(req.params.id, req.user);
  course.status = 'archived';
  await course.save();
  res.json({ success: true, message: 'Course archived.', course });
});


exports.deleteCourse = asyncHandler(async (req, res) => {
  const course = await getOwnedCourse(req.params.id, req.user);
    
  const issued = await Certificate.countDocuments({ course: course._id });
  if (issued > 0) {
    throw new AppError('This course has issued certificates and cannot be deleted. Archive it instead.', 409);
  }
  await Lesson.deleteMany({ course: course._id });
  await Module.deleteMany({ course: course._id });
    await Enrollment.deleteMany({ course: course._id });
      await LessonProgress.deleteMany({ course: course._id });
        await Attempt.deleteMany({ course: course._id });
  await Quiz.deleteMany({ course: course._id });
    const subs = await Submission.find({ course: course._id }).select('storedName');
  await Promise.all(subs.map((s) => removeStored(s.storedName)));
  await Submission.deleteMany({ course: course._id });
  await Assignment.deleteMany({ course: course._id });
  await course.deleteOne();
  res.json({ success: true, message: 'Course deleted.' });
});
const Course = require('../models/Course');
const Lesson = require('../models/Lesson');
const Enrollment = require('../models/Enrollment');
const LessonProgress = require('../models/LessonProgress');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { isLessonUnlocked } = require('../utils/progress');
const { loadCourseState } = require('../utils/progressService');


const requireEnrollment = async (studentId, courseId) => {
  const enrollment = await Enrollment.findOne({ student: studentId, course: courseId });
  if (!enrollment) throw new AppError('You are not enrolled in this course.', 403);
  return enrollment;
};


const getAccessibleLesson = async (lessonId, user) => {
  const lesson = await Lesson.findById(lessonId);
  if (!lesson) throw new AppError('Lesson not found.', 404);

  const course = await Course.findById(lesson.course);
  if (!course) throw new AppError('Course not found.', 404);

  const enrollment = await requireEnrollment(user._id, course._id);
  const state = await loadCourseState(user._id, course._id);

  const unlocked = isLessonUnlocked(
    state.orderedIds,
    state.completedIds,
    lesson._id.toString(),
    course.sequentialUnlock
  );
  if (!unlocked) {
    throw new AppError('This lesson is locked. Complete the previous lessons first.', 403);
  }
  return { lesson, course, enrollment, state };
};


exports.getLearnData = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.id).populate('instructor', 'name avatar');
  if (!course) throw new AppError('Course not found.', 404);

  const enrollment = await requireEnrollment(req.user._id, course._id);
  const state = await loadCourseState(req.user._id, course._id);

  const flag = (lesson) => ({
    _id: lesson._id,
    title: lesson.title,
    type: lesson.type,
    order: lesson.order,
    completed: state.completedIds.has(lesson._id.toString()),
    locked: !isLessonUnlocked(
      state.orderedIds,
      state.completedIds,
      lesson._id.toString(),
      course.sequentialUnlock
    ),
  });

  const syllabus = state.modules.map((m) => ({
    _id: m._id,
    title: m.title,
    order: m.order,
    lessons: state.ordered.filter((l) => l.module.toString() === m._id.toString()).map(flag),
  }));

 
  const last = enrollment.lastLesson ? enrollment.lastLesson.toString() : null;
  const lastIsValid =
    last &&
    state.orderedIds.includes(last) &&
    isLessonUnlocked(state.orderedIds, state.completedIds, last, course.sequentialUnlock);
  const firstIncomplete = state.orderedIds.find((id) => !state.completedIds.has(id));
  const resumeLessonId = lastIsValid ? last : firstIncomplete || state.orderedIds[0] || null;

  res.json({
    success: true,
    course,
    syllabus,
    progress: { completed: state.completed, total: state.total, percent: state.percent },
    resumeLessonId,
  });
});


exports.getLesson = asyncHandler(async (req, res) => {
  const { lesson, enrollment, state } = await getAccessibleLesson(req.params.id, req.user);


  enrollment.lastLesson = lesson._id;
  await enrollment.save();

  const id = lesson._id.toString();
  const index = state.orderedIds.indexOf(id);

  res.json({
    success: true,
    lesson,
    completed: state.completedIds.has(id),
    prevLessonId: index > 0 ? state.orderedIds[index - 1] : null,
    nextLessonId: index < state.orderedIds.length - 1 ? state.orderedIds[index + 1] : null,
    progress: { completed: state.completed, total: state.total, percent: state.percent },
  });
});


exports.completeLesson = asyncHandler(async (req, res) => {
  const { lesson, course, enrollment } = await getAccessibleLesson(req.params.id, req.user);


  await LessonProgress.updateOne(
    { student: req.user._id, lesson: lesson._id },
    { $setOnInsert: { course: course._id, completedAt: new Date() } },
    { upsert: true }
  );

  enrollment.lastLesson = lesson._id;
  await enrollment.save();

  const state = await loadCourseState(req.user._id, course._id);
  res.json({
    success: true,
    message: 'Lesson marked as complete.',
    progress: { completed: state.completed, total: state.total, percent: state.percent },
  });
});
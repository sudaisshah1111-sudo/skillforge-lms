const Module = require('../models/Module');
const Lesson = require('../models/Lesson');
const LessonProgress = require('../models/LessonProgress');
const { calculateProgress } = require('./progress');


exports.loadCourseState = async (studentId, courseId) => {
  const modules = await Module.find({ course: courseId }).sort('order').lean();
  const lessons = await Lesson.find({ course: courseId }).lean();


  const moduleOrder = new Map(modules.map((m) => [m._id.toString(), m.order]));
  const ordered = lessons
    .filter((l) => moduleOrder.has(l.module.toString()))
    .sort(
      (a, b) =>
        moduleOrder.get(a.module.toString()) - moduleOrder.get(b.module.toString()) ||
        a.order - b.order
    );
  const orderedIds = ordered.map((l) => l._id.toString());
  const existing = new Set(orderedIds);

 
  const done = await LessonProgress.find({ student: studentId, course: courseId }).lean();
  const completedIds = new Set(
    done.map((d) => d.lesson.toString()).filter((id) => existing.has(id))
  );

  return {
    modules,
    ordered,
    orderedIds,
    completedIds,
    total: ordered.length,
    completed: completedIds.size,
    percent: calculateProgress(completedIds.size, ordered.length),
  };
};
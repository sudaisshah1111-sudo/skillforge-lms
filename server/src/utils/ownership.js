const Course = require('../models/Course');
const Module = require('../models/Module');
const Lesson = require('../models/Lesson');
const AppError = require('./AppError');


exports.getOwnedCourse = async (courseId, user) => {
  const course = await Course.findById(courseId);
  if (!course) throw new AppError('Course not found.', 404);
  if (course.instructor.toString() !== user._id.toString()) {
    throw new AppError('You can only manage your own courses.', 403);
  }
  return course;
};


exports.getOwnedModule = async (moduleId, user) => {
  const mod = await Module.findById(moduleId);
  if (!mod) throw new AppError('Module not found.', 404);
  const course = await exports.getOwnedCourse(mod.course, user);
  return { mod, course };
};


exports.getOwnedLesson = async (lessonId, user) => {
  const lesson = await Lesson.findById(lessonId);
  if (!lesson) throw new AppError('Lesson not found.', 404);
  const course = await exports.getOwnedCourse(lesson.course, user);
  return { lesson, course };
};

exports.moveInOrder = async (Model, doc, filter, direction) => {
  const up = direction === 'up';
  const neighbour = await Model.findOne({
    ...filter,
    order: up ? { $lt: doc.order } : { $gt: doc.order },
  }).sort({ order: up ? -1 : 1 });

  if (!neighbour) return false; 
  const temp = doc.order;
  doc.order = neighbour.order;
  neighbour.order = temp;
  await doc.save();
  await neighbour.save();
  return true;
};


exports.nextOrder = async (Model, filter) => {
  const last = await Model.findOne(filter).sort({ order: -1 });
  return last ? last.order + 1 : 1;
};
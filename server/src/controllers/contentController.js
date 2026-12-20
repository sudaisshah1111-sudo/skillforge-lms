const Module = require('../models/Module');
const Lesson = require('../models/Lesson');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const {
  getOwnedCourse,
  getOwnedModule,
  getOwnedLesson,
  moveInOrder,
  nextOrder,
} = require('../utils/ownership');


const validateLesson = ({ type, content, videoUrl, fileUrl }) => {
  if (!['text', 'video', 'file'].includes(type)) {
    throw new AppError('Lesson type must be text, video or file.', 400);
  }
  if (type === 'text' && !content) throw new AppError('Text lessons need content.', 400);
  if (type === 'video') {
    const ok = /^https?:\/\/(www\.)?(youtube\.com|youtu\.be|drive\.google\.com)\//i.test(videoUrl || '');
    if (!ok) throw new AppError('Video link must be a YouTube or Google Drive URL.', 400);
  }
  if (type === 'file' && !/^https?:\/\//i.test(fileUrl || '')) {
    throw new AppError('File lessons need a valid file URL.', 400);
  }
};


exports.addModule = asyncHandler(async (req, res) => {
  const course = await getOwnedCourse(req.params.courseId, req.user);
  const order = await nextOrder(Module, { course: course._id });
  const mod = await Module.create({ course: course._id, title: req.body.title, order });
  res.status(201).json({ success: true, module: mod });
});


exports.updateModule = asyncHandler(async (req, res) => {
  const { mod } = await getOwnedModule(req.params.id, req.user);
  if (req.body.title !== undefined) mod.title = req.body.title;
  await mod.save();
  res.json({ success: true, module: mod });
});

exports.moveModule = asyncHandler(async (req, res) => {
  const { direction } = req.body;
  if (!['up', 'down'].includes(direction)) throw new AppError('Direction must be up or down.', 400);
  const { mod } = await getOwnedModule(req.params.id, req.user);
  const moved = await moveInOrder(Module, mod, { course: mod.course }, direction);
  res.json({ success: true, moved });
});


exports.deleteModule = asyncHandler(async (req, res) => {
  const { mod } = await getOwnedModule(req.params.id, req.user);
  await Lesson.deleteMany({ module: mod._id });
  await mod.deleteOne();
  res.json({ success: true, message: 'Module deleted.' });
});



// POST /api/instructor/modules/:moduleId/lessons
exports.addLesson = asyncHandler(async (req, res) => {
  const { mod, course } = await getOwnedModule(req.params.moduleId, req.user);
  validateLesson(req.body);

  const { title, type, content, videoUrl, fileUrl } = req.body;
  const order = await nextOrder(Lesson, { module: mod._id });
  const lesson = await Lesson.create({
    course: course._id,
    module: mod._id,
    title,
    type,
    content,
    videoUrl,
    fileUrl,
    order,
  });
  res.status(201).json({ success: true, lesson });
});


exports.updateLesson = asyncHandler(async (req, res) => {
  const { lesson } = await getOwnedLesson(req.params.id, req.user);
  const merged = {
    type: req.body.type ?? lesson.type,
    content: req.body.content ?? lesson.content,
    videoUrl: req.body.videoUrl ?? lesson.videoUrl,
    fileUrl: req.body.fileUrl ?? lesson.fileUrl,
  };
  validateLesson(merged);

  if (req.body.title !== undefined) lesson.title = req.body.title;
  Object.assign(lesson, merged);
  await lesson.save();
  res.json({ success: true, lesson });
});


exports.moveLesson = asyncHandler(async (req, res) => {
  const { direction } = req.body;
  if (!['up', 'down'].includes(direction)) throw new AppError('Direction must be up or down.', 400);
  const { lesson } = await getOwnedLesson(req.params.id, req.user);
  const moved = await moveInOrder(Lesson, lesson, { module: lesson.module }, direction);
  res.json({ success: true, moved });
});


exports.deleteLesson = asyncHandler(async (req, res) => {
  const { lesson } = await getOwnedLesson(req.params.id, req.user);
  await lesson.deleteOne();
  res.json({ success: true, message: 'Lesson deleted.' });
});
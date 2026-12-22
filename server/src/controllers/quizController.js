const Quiz = require('../models/Quiz');
const Attempt = require('../models/Attempt');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { getOwnedCourse } = require('../utils/ownership');
const { validateQuestions } = require('../utils/quizLogic');


const cleanQuestions = (questions) =>
  questions.map((q) => ({
    text: q.text,
    type: q.type,
    points: q.points || 1,
    options: q.options.map((o) => ({ text: o.text, isCorrect: o.isCorrect === true })),
  }));


const getOwnedQuiz = async (quizId, user) => {
  const quiz = await Quiz.findById(quizId);
  if (!quiz) throw new AppError('Quiz not found.', 404);
  const course = await getOwnedCourse(quiz.course, user);
  return { quiz, course };
};


exports.createQuiz = asyncHandler(async (req, res) => {
  const course = await getOwnedCourse(req.params.courseId, req.user);

  const error = validateQuestions(req.body.questions);
  if (error) throw new AppError(error, 400);

  const { title, timeLimitMinutes, passingScore, maxAttempts } = req.body;
  const quiz = await Quiz.create({
    course: course._id,
    title,
    timeLimitMinutes,
    passingScore,
    maxAttempts,
    questions: cleanQuestions(req.body.questions),
  });
  res.status(201).json({ success: true, quiz });
});


exports.listQuizzes = asyncHandler(async (req, res) => {
  const course = await getOwnedCourse(req.params.courseId, req.user);
  const quizzes = await Quiz.find({ course: course._id }).sort('createdAt').lean();
  const list = quizzes.map((q) => ({
    _id: q._id,
    title: q.title,
    timeLimitMinutes: q.timeLimitMinutes,
    passingScore: q.passingScore,
    maxAttempts: q.maxAttempts,
    questionCount: q.questions.length,
  }));
  res.json({ success: true, count: list.length, quizzes: list });
});


exports.getQuiz = asyncHandler(async (req, res) => {
  const { quiz } = await getOwnedQuiz(req.params.id, req.user);
  res.json({ success: true, quiz });
});


exports.updateQuiz = asyncHandler(async (req, res) => {
  const { quiz } = await getOwnedQuiz(req.params.id, req.user);

  if (req.body.questions !== undefined) {
   
    const used = await Attempt.countDocuments({ quiz: quiz._id });
    if (used > 0) {
      throw new AppError('Questions cannot be changed after students have attempted this quiz.', 409);
    }
    const error = validateQuestions(req.body.questions);
    if (error) throw new AppError(error, 400);
    quiz.questions = cleanQuestions(req.body.questions);
  }

  ['title', 'timeLimitMinutes', 'passingScore', 'maxAttempts'].forEach((field) => {
    if (req.body[field] !== undefined) quiz[field] = req.body[field];
  });

  await quiz.save();
  res.json({ success: true, quiz });
});


exports.deleteQuiz = asyncHandler(async (req, res) => {
  const { quiz } = await getOwnedQuiz(req.params.id, req.user);
  await Attempt.deleteMany({ quiz: quiz._id });
  await quiz.deleteOne();
  res.json({ success: true, message: 'Quiz deleted.' });
});
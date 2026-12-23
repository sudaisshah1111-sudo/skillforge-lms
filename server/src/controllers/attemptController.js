const Quiz = require('../models/Quiz');
const Attempt = require('../models/Attempt');
const Enrollment = require('../models/Enrollment');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { shuffle, gradeQuiz } = require('../utils/quizLogic');
const { autoIssueCertificate } = require('../utils/certificateService');

// Extra time allowed for network delay when the student presses Submit
const GRACE_MS = 2000;

const requireEnrollment = async (studentId, courseId) => {
  const enrollment = await Enrollment.findOne({ student: studentId, course: courseId });
  if (!enrollment) throw new AppError('You are not enrolled in this course.', 403);
  return enrollment;
};

const findQuestion = (quiz, id) => quiz.questions.find((q) => q._id.toString() === String(id));
const findOption = (question, id) => question.options.find((o) => o._id.toString() === String(id));

// True when the time limit (plus the small grace) has passed
const isPastDeadline = (attempt) => Date.now() > attempt.expiresAt.getTime() + GRACE_MS;

// The questions as the student sees them: random order, and NO "isCorrect" field at all
const buildQuestions = (quiz, attempt) =>
  attempt.layout.map((item) => {
    const q = findQuestion(quiz, item.question);
    return {
      _id: q._id,
      text: q.text,
      type: q.type,
      points: q.points,
      options: item.options.map((optionId) => {
        const o = findOption(q, optionId);
        return { _id: o._id, text: o.text };
      }),
    };
  });

// Timer information. "remainingSeconds" is calculated by the server clock.
const buildAttemptInfo = (quiz, attempt) => {
  const now = Date.now();
  return {
    _id: attempt._id,
    quizId: quiz._id,
    quizTitle: quiz.title,
    timeLimitMinutes: quiz.timeLimitMinutes,
    startedAt: attempt.startedAt,
    expiresAt: attempt.expiresAt,
    serverTime: new Date(now),
    remainingSeconds: Math.max(0, Math.floor((attempt.expiresAt.getTime() - now) / 1000)),
  };
};

// Grades the answers and saves the attempt as finished
const gradeAndSave = async (attempt, quiz, answerMap, status) => {
  const graded = gradeQuiz(quiz.questions, answerMap, quiz.passingScore);
  attempt.answers = Object.entries(answerMap).map(([question, selected]) => ({ question, selected }));
  attempt.pointsEarned = graded.pointsEarned;
  attempt.totalPoints = graded.totalPoints;
  attempt.score = graded.score;
  attempt.passed = graded.passed;
  attempt.status = status;
  attempt.submittedAt = new Date();
  await attempt.save();
};

// Result page data. Correct answers are included here, only because the attempt is finished.
const buildResult = (quiz, attempt) => {
  const answerMap = {};
  attempt.answers.forEach((a) => {
    answerMap[a.question.toString()] = a.selected.map(String);
  });
  const graded = gradeQuiz(quiz.questions, answerMap, quiz.passingScore);

  const review = attempt.layout.map((item) => {
    const q = findQuestion(quiz, item.question);
    const selectedIds = answerMap[q._id.toString()] || [];
    return {
      questionId: q._id,
      text: q.text,
      type: q.type,
      points: q.points,
      isCorrect: graded.results[q._id.toString()],
      options: item.options.map((optionId) => {
        const o = findOption(q, optionId);
        return {
          _id: o._id,
          text: o.text,
          isCorrect: o.isCorrect,
          selected: selectedIds.includes(o._id.toString()),
        };
      }),
    };
  });

  return {
    success: true,
    result: {
      attemptId: attempt._id,
      quizTitle: quiz.title,
      status: attempt.status,
      score: attempt.score,
      passed: attempt.passed,
      passingScore: quiz.passingScore,
      pointsEarned: attempt.pointsEarned,
      totalPoints: attempt.totalPoints,
      startedAt: attempt.startedAt,
      submittedAt: attempt.submittedAt,
    },
    review,
  };
};

// GET /api/student/courses/:id/quizzes
exports.listCourseQuizzes = asyncHandler(async (req, res) => {
  await requireEnrollment(req.user._id, req.params.id);

  const quizzes = await Quiz.find({ course: req.params.id }).sort('createdAt').lean();
  const attempts = await Attempt.find({
    student: req.user._id,
    quiz: { $in: quizzes.map((q) => q._id) },
  }).lean();

  const list = quizzes.map((q) => {
    const mine = attempts.filter((a) => a.quiz.toString() === q._id.toString());
    const finished = mine.filter((a) => a.status !== 'in_progress');
    return {
      _id: q._id,
      title: q.title,
      timeLimitMinutes: q.timeLimitMinutes,
      passingScore: q.passingScore,
      maxAttempts: q.maxAttempts,
      questionCount: q.questions.length,
      attemptsUsed: mine.length,
      attemptsLeft: Math.max(0, q.maxAttempts - mine.length),
      bestScore: finished.length ? Math.max(...finished.map((a) => a.score)) : null,
      passed: finished.some((a) => a.passed),
      hasOpenAttempt: mine.some((a) => a.status === 'in_progress'),
    };
  });

  res.json({ success: true, count: list.length, quizzes: list });
});

// POST /api/student/quizzes/:id/start
exports.startAttempt = asyncHandler(async (req, res) => {
  const quiz = await Quiz.findById(req.params.id);
  if (!quiz) throw new AppError('Quiz not found.', 404);
  await requireEnrollment(req.user._id, quiz.course);

  // If an attempt is already running, give it back instead of starting a second one
  const open = await Attempt.findOne({ quiz: quiz._id, student: req.user._id, status: 'in_progress' });
  if (open) {
    if (!isPastDeadline(open)) {
      return res.json({
        success: true,
        resumed: true,
        attempt: buildAttemptInfo(quiz, open),
        questions: buildQuestions(quiz, open),
      });
    }
    // The abandoned attempt ran out of time: close it (scores 0, still counts as an attempt)
    await gradeAndSave(open, quiz, {}, 'expired');
  }

  const used = await Attempt.countDocuments({ quiz: quiz._id, student: req.user._id });
  if (used >= quiz.maxAttempts) {
    throw new AppError('You have used all attempts for this quiz.', 403);
  }
  if (quiz.questions.length === 0) throw new AppError('This quiz has no questions.', 400);

  // The SERVER decides when the attempt started and when it ends
  const startedAt = new Date();
  const expiresAt = new Date(startedAt.getTime() + quiz.timeLimitMinutes * 60 * 1000);

  // Randomize question order and the option order inside every question
  const layout = shuffle(quiz.questions.map((q) => q._id)).map((questionId) => ({
    question: questionId,
    options: shuffle(findQuestion(quiz, questionId).options.map((o) => o._id)),
  }));

  const attempt = await Attempt.create({
    quiz: quiz._id,
    course: quiz.course,
    student: req.user._id,
    startedAt,
    expiresAt,
    layout,
  });

  res.status(201).json({
    success: true,
    resumed: false,
    attempt: buildAttemptInfo(quiz, attempt),
    questions: buildQuestions(quiz, attempt),
  });
});

// GET /api/student/attempts/:id  (running attempt = questions only, finished = result + review)
exports.getAttempt = asyncHandler(async (req, res) => {
  // Filtering by student means nobody can open another student's attempt (404)
  const attempt = await Attempt.findOne({ _id: req.params.id, student: req.user._id });
  if (!attempt) throw new AppError('Attempt not found.', 404);
  const quiz = await Quiz.findById(attempt.quiz);
  if (!quiz) throw new AppError('Quiz not found.', 404);

  if (attempt.status === 'in_progress' && isPastDeadline(attempt)) {
    await gradeAndSave(attempt, quiz, {}, 'expired');
  }

  if (attempt.status === 'in_progress') {
    return res.json({
      success: true,
      attempt: buildAttemptInfo(quiz, attempt),
      questions: buildQuestions(quiz, attempt),
    });
  }
  res.json(buildResult(quiz, attempt));
});

// POST /api/student/attempts/:id/submit   body: { answers: [{ questionId, selected: [optionId] }] }
exports.submitAttempt = asyncHandler(async (req, res) => {
  const attempt = await Attempt.findOne({ _id: req.params.id, student: req.user._id });
  if (!attempt) throw new AppError('Attempt not found.', 404);
  if (attempt.status !== 'in_progress') {
    throw new AppError('This attempt was already finished.', 409);
  }
  const quiz = await Quiz.findById(attempt.quiz);
  if (!quiz) throw new AppError('Quiz not found.', 404);

  // THE TIMER CHECK: uses the server clock and the stored expiry time
  if (isPastDeadline(attempt)) {
    await gradeAndSave(attempt, quiz, {}, 'expired');
    throw new AppError('Time is up. This submission was rejected and the attempt scored 0.', 403);
  }

  // Keep only answers that point to real questions and real options of this quiz
  const answerMap = {};
  const sent = Array.isArray(req.body.answers) ? req.body.answers : [];
  sent.forEach((a) => {
    const q = a && findQuestion(quiz, a.questionId);
    if (!q || !Array.isArray(a.selected)) return;
    answerMap[q._id.toString()] = a.selected
      .map(String)
      .filter((id) => q.options.some((o) => o._id.toString() === id));
  });

   await gradeAndSave(attempt, quiz, answerMap, 'submitted');
  // A passed quiz may be the last requirement for the certificate
  if (attempt.passed) await autoIssueCertificate(req.user._id, quiz.course);
  res.json(buildResult(quiz, attempt));
});
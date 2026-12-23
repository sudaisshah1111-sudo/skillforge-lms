const Course = require('../models/Course');
const User = require('../models/User');
const Enrollment = require('../models/Enrollment');
const Quiz = require('../models/Quiz');
const Attempt = require('../models/Attempt');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const Certificate = require('../models/Certificate');
const AppError = require('./AppError');
const { loadCourseState } = require('./progressService');
const { checkEligibility, generateCertificateId } = require('./certificateLogic');
const { notifyCertificateIssued } = require('./notificationService');


exports.getEligibility = async (studentId, courseId) => {
  // 1. Lessons
  const state = await loadCourseState(studentId, courseId);

  
  const quizzes = await Quiz.find({ course: courseId }).select('_id').lean();
  const passedAttempts = await Attempt.find({
    student: studentId,
    course: courseId,
    status: 'submitted',
    passed: true,
  })
    .select('quiz')
    .lean();
  const passedQuizIds = new Set(passedAttempts.map((a) => a.quiz.toString()));
  const quizInputs = quizzes.map((q) => ({ passed: passedQuizIds.has(q._id.toString()) }));

  const assignments = await Assignment.find({ course: courseId }).select('passingMarks').lean();
  const graded = await Submission.find({ student: studentId, course: courseId, status: 'graded' })
    .select('assignment marks')
    .lean();
  const marksByAssignment = Object.fromEntries(graded.map((s) => [s.assignment.toString(), s.marks]));
  const assignmentInputs = assignments.map((a) => ({
    marks: marksByAssignment[a._id.toString()] ?? null,
    passingMarks: a.passingMarks,
  }));

  return checkEligibility({
    totalLessons: state.total,
    completedLessons: state.completed,
    quizzes: quizInputs,
    assignments: assignmentInputs,
  });
};


exports.issueCertificate = async (user, courseId) => {
  const enrolled = await Enrollment.exists({ student: user._id, course: courseId });
  if (!enrolled) throw new AppError('You are not enrolled in this course.', 403);

  const existing = await Certificate.findOne({ student: user._id, course: courseId });
  if (existing) return { certificate: existing, created: false };

  const course = await Course.findById(courseId).populate('instructor', 'name');
  if (!course) throw new AppError('Course not found.', 404);

  const result = await exports.getEligibility(user._id, course._id);
  if (!result.eligible) {
    throw new AppError(`You have not met all the requirements yet. ${result.reasons.join(' ')}`, 403);
  }

 
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const certificate = await Certificate.create({
        certificateId: generateCertificateId(),
        student: user._id,
        course: course._id,
        studentName: user.name,
        courseTitle: course.title,
        instructorName: course.instructor ? course.instructor.name : 'Instructor',
        completedAt: new Date(),
      });
      
      await notifyCertificateIssued({ student: user, certificate });
      return { certificate, created: true };
    } catch (err) {
      if (err.code !== 11000) throw err;
      
      const again = await Certificate.findOne({ student: user._id, course: courseId });
      if (again) return { certificate: again, created: false };
    }
  }
  throw new AppError('Could not generate a certificate ID. Please try again.', 500);
};


exports.autoIssueCertificate = async (studentId, courseId) => {
  try {
    if (await Certificate.exists({ student: studentId, course: courseId })) return null;
    const user = await User.findById(studentId);
    if (!user) return null;
    const { certificate, created } = await exports.issueCertificate(user, courseId);
    return created ? certificate : null;
  } catch (err) {
    if (err.statusCode !== 403) console.error('Automatic certificate failed:', err.message);
    return null;
  }
};
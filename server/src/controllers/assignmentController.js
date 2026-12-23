const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { getOwnedCourse } = require('../utils/ownership');
const { removeStored, sendStored, publicSubmission } = require('../utils/fileStorage');
const Course = require('../models/Course');
const { notifyAssignmentGraded } = require('../utils/notificationService');
const { autoIssueCertificate } = require('../utils/certificateService');


const getOwnedAssignment = async (id, user) => {
  const assignment = await Assignment.findById(id);
  if (!assignment) throw new AppError('Assignment not found.', 404);
  const course = await getOwnedCourse(assignment.course, user);
  return { assignment, course };
};


const parseMarks = (raw) => {
  if (raw === undefined || raw === null || typeof raw === 'boolean') return NaN;
  if (typeof raw === 'string' && raw.trim() === '') return NaN;
  return Number(raw);
};


exports.createAssignment = asyncHandler(async (req, res) => {
  const course = await getOwnedCourse(req.params.courseId, req.user);
  const { title, description, dueDate, passingMarks } = req.body;
  const assignment = await Assignment.create({
    course: course._id,
    title,
    description,
    dueDate: dueDate || null,
    passingMarks,
  });
  res.status(201).json({ success: true, assignment });
});


exports.listAssignments = asyncHandler(async (req, res) => {
  const course = await getOwnedCourse(req.params.courseId, req.user);
  const assignments = await Assignment.find({ course: course._id }).sort('createdAt').lean();

  const rows = await Submission.aggregate([
    { $match: { assignment: { $in: assignments.map((a) => a._id) } } },
    { $group: { _id: { assignment: '$assignment', status: '$status' }, count: { $sum: 1 } } },
  ]);
  const counts = {};
  rows.forEach((r) => {
    const key = r._id.assignment.toString();
    counts[key] = counts[key] || { submitted: 0, graded: 0 };
    counts[key][r._id.status] = r.count;
  });

  const list = assignments.map((a) => {
    const c = counts[a._id.toString()] || { submitted: 0, graded: 0 };
    return { ...a, submissionCount: c.submitted + c.graded, pendingCount: c.submitted, gradedCount: c.graded };
  });
  res.json({ success: true, count: list.length, assignments: list });
});


exports.updateAssignment = asyncHandler(async (req, res) => {
  const { assignment } = await getOwnedAssignment(req.params.id, req.user);
  ['title', 'description', 'passingMarks'].forEach((field) => {
    if (req.body[field] !== undefined) assignment[field] = req.body[field];
  });
  if (req.body.dueDate !== undefined) assignment.dueDate = req.body.dueDate || null;
  await assignment.save();
  res.json({ success: true, assignment });
});


exports.deleteAssignment = asyncHandler(async (req, res) => {
  const { assignment } = await getOwnedAssignment(req.params.id, req.user);
  const submissions = await Submission.find({ assignment: assignment._id }).select('storedName');
  await Promise.all(submissions.map((s) => removeStored(s.storedName)));
  await Submission.deleteMany({ assignment: assignment._id });
  await assignment.deleteOne();
  res.json({ success: true, message: 'Assignment deleted.' });
});


exports.listSubmissions = asyncHandler(async (req, res) => {
  const { assignment } = await getOwnedAssignment(req.params.id, req.user);
  const submissions = await Submission.find({ assignment: assignment._id })
    .select('-storedName')
    .populate('student', 'name email')
    .sort('-submittedAt')
    .lean();
  res.json({ success: true, count: submissions.length, passingMarks: assignment.passingMarks, submissions });
});


exports.gradeSubmission = asyncHandler(async (req, res) => {
  const submission = await Submission.findById(req.params.id);
  if (!submission) throw new AppError('Submission not found.', 404);
  await getOwnedCourse(submission.course, req.user);

  const marks = parseMarks(req.body.marks);
  if (!Number.isFinite(marks) || marks < 0 || marks > 100) {
    throw new AppError('Marks must be a number between 0 and 100.', 400);
  }
  const feedback = String(req.body.feedback || '').trim();
  if (feedback.length > 2000) throw new AppError('Feedback is too long (maximum 2000 characters).', 400);

  const assignment = await Assignment.findById(submission.assignment);

  submission.marks = marks;
  submission.feedback = feedback;
  submission.status = 'graded';
  submission.gradedAt = new Date();
  submission.gradedBy = req.user._id;
    await submission.save();

  // Tell the student (bell + email), then check if this grade completed the certificate requirements
  const courseDoc = await Course.findById(submission.course).select('title');
  await notifyAssignmentGraded({
    studentId: submission.student,
    courseId: submission.course,
    courseTitle: courseDoc ? courseDoc.title : 'your course',
    assignmentTitle: assignment.title,
    marks,
    passingMarks: assignment.passingMarks,
  });
  await autoIssueCertificate(submission.student, submission.course);

  res.json({
    success: true,
    message: 'Submission graded.',
    submission: publicSubmission(submission),
    passed: marks >= assignment.passingMarks,
  });
});


exports.downloadSubmission = asyncHandler(async (req, res, next) => {
  const submission = await Submission.findById(req.params.id);
  if (!submission) throw new AppError('Submission not found.', 404);
  await getOwnedCourse(submission.course, req.user);
  sendStored(res, next, submission);
});
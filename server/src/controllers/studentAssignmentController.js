const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const Enrollment = require('../models/Enrollment');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { validateUpload } = require('../utils/fileValidation');
const { saveBuffer, removeStored, sendStored, publicSubmission } = require('../utils/fileStorage');

const requireEnrollment = async (studentId, courseId) => {
  const enrollment = await Enrollment.findOne({ student: studentId, course: courseId });
  if (!enrollment) throw new AppError('You are not enrolled in this course.', 403);
};


exports.listCourseAssignments = asyncHandler(async (req, res) => {
  await requireEnrollment(req.user._id, req.params.id);

  const assignments = await Assignment.find({ course: req.params.id }).sort('createdAt').lean();
  const submissions = await Submission.find({
    student: req.user._id,
    assignment: { $in: assignments.map((a) => a._id) },
  })
    .select('-storedName')
    .lean();
  const byAssignment = Object.fromEntries(submissions.map((s) => [s.assignment.toString(), s]));

  const list = assignments.map((a) => {
    const s = byAssignment[a._id.toString()];
    return {
      _id: a._id,
      title: a.title,
      description: a.description,
      dueDate: a.dueDate,
      passingMarks: a.passingMarks,
      isClosed: !!a.dueDate && a.dueDate.getTime() < Date.now(),
      submission: s ? { ...s, passed: s.status === 'graded' ? s.marks >= a.passingMarks : null } : null,
    };
  });
  res.json({ success: true, count: list.length, assignments: list });
});


exports.submitAssignment = asyncHandler(async (req, res) => {
  const assignment = await Assignment.findById(req.params.id);
  if (!assignment) throw new AppError('Assignment not found.', 404);
  await requireEnrollment(req.user._id, assignment.course);

  if (assignment.dueDate && Date.now() > assignment.dueDate.getTime()) {
    throw new AppError('The deadline for this assignment has passed.', 403);
  }

  const existing = await Submission.findOne({ assignment: assignment._id, student: req.user._id });
  if (existing && existing.status === 'graded') {
    throw new AppError('This submission was already graded and cannot be replaced.', 409);
  }

 
  const check = validateUpload(req.file);
  if (check.error) throw new AppError(check.error, 400);

  const storedName = await saveBuffer(req.file.buffer, check.type.ext);

  try {
    if (existing) {
    
      const oldName = existing.storedName;
      existing.originalName = check.safeName;
      existing.storedName = storedName;
      existing.mimeType = check.type.mime;
      existing.size = req.file.size;
      existing.submittedAt = new Date();
      await existing.save();
      await removeStored(oldName);
      return res.json({ success: true, message: 'Submission replaced.', submission: publicSubmission(existing) });
    }

    const submission = await Submission.create({
      assignment: assignment._id,
      course: assignment.course,
      student: req.user._id,
      originalName: check.safeName,
      storedName,
      mimeType: check.type.mime,
      size: req.file.size,
    });
    return res.status(201).json({ success: true, message: 'Submitted.', submission: publicSubmission(submission) });
  } catch (err) {
  
    await removeStored(storedName);
    throw err;
  }
});


exports.getMySubmission = asyncHandler(async (req, res) => {
  const submission = await Submission.findOne({ assignment: req.params.id, student: req.user._id })
    .select('-storedName')
    .lean();
  if (!submission) throw new AppError('You have not submitted this assignment.', 404);
  const assignment = await Assignment.findById(req.params.id);
  res.json({
    success: true,
    submission,
    passingMarks: assignment ? assignment.passingMarks : null,
    passed: submission.status === 'graded' && assignment ? submission.marks >= assignment.passingMarks : null,
  });
});


exports.downloadMyFile = asyncHandler(async (req, res, next) => {
  // Filtering by student: someone else's submission looks like it does not exist (404)
  const submission = await Submission.findOne({ _id: req.params.id, student: req.user._id });
  if (!submission) throw new AppError('Submission not found.', 404);
  sendStored(res, next, submission);
});
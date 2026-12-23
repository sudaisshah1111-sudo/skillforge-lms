const Notification = require('../models/Notification');
const User = require('../models/User');
const { enqueueEmail } = require('./emailQueue');
const templates = require('./emailTemplates');

const baseUrl = () => (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');


const guarded = (label, fn) => async (...args) => {
  try {
    return await fn(...args);
  } catch (err) {
    console.error(`Notification "${label}" failed:`, err.message);
    return null;
  }
};

const createInApp = (userId, { type, title, message, link = '' }) =>
  Notification.create({ user: userId, type, title, message, link });

const queueEmail = (user, mail) => enqueueEmail({ to: user.email, ...mail });


exports.notifyUser = guarded('generic', (userId, payload) => createInApp(userId, payload));


exports.notifyEnrollment = guarded('enrollment', async ({ student, course }) => {
  await createInApp(student._id, {
    type: 'enrollment',
    title: 'Enrolled successfully',
    message: `You are now enrolled in "${course.title}".`,
    link: `/courses/${course._id}`,
  });
  await queueEmail(
    student,
    templates.enrollment({ name: student.name, courseTitle: course.title, url: `${baseUrl()}/courses/${course._id}` })
  );
  await createInApp(course.instructor, {
    type: 'new_student',
    title: 'New student enrolled',
    message: `${student.name} enrolled in "${course.title}".`,
    link: '/instructor/dashboard',
  });
});

exports.notifyAssignmentGraded = guarded(
  'assignment graded',
  async ({ studentId, courseId, courseTitle, assignmentTitle, marks, passingMarks }) => {
    const student = await User.findById(studentId).select('name email');
    if (!student) return;
    await createInApp(student._id, {
      type: 'assignment_graded',
      title: 'Assignment graded',
      message: `You scored ${marks}/100 on "${assignmentTitle}" in "${courseTitle}"${
        marks >= passingMarks ? '' : ' (below the passing mark)'
      }.`,
      link: `/courses/${courseId}`,
    });
    await queueEmail(
      student,
      templates.assignmentGraded({
        name: student.name,
        assignmentTitle,
        courseTitle,
        marks,
        passingMarks,
        url: `${baseUrl()}/courses/${courseId}`,
      })
    );
  }
);

exports.notifyCertificateIssued = guarded('certificate', async ({ student, certificate }) => {
  await createInApp(student._id, {
    type: 'certificate',
    title: 'Certificate issued',
    message: `Your certificate for "${certificate.courseTitle}" is ready. ID: ${certificate.certificateId}`,
    link: '/certificates',
  });
  await queueEmail(
    student,
    templates.certificateIssued({
      name: student.name,
      courseTitle: certificate.courseTitle,
      certificateId: certificate.certificateId,
      verifyUrl: `${baseUrl()}/verify/${certificate.certificateId}`,
      url: `${baseUrl()}/certificates`,
    })
  );
});

exports.notifyInstructorApproved = guarded('instructor approved', async (user) => {
  await createInApp(user._id, {
    type: 'instructor_approved',
    title: 'Account approved',
    message: 'An administrator approved your instructor account. You can now publish courses.',
    link: '/instructor/dashboard',
  });
  await queueEmail(user, templates.instructorApproved({ name: user.name, url: `${baseUrl()}/instructor/dashboard` }));
});
// Phase 8 test: notifications, email queue, auto certificates, forgot password, dashboards, admin tools.
// Run:  node tests/phase8.js   (needs the test users from smoke.js and the admin from npm run seed:admin)
require('dotenv').config();
const mongoose = require('mongoose');
const Certificate = require('../src/models/Certificate');
const EmailJob = require('../src/models/EmailJob');
const User = require('../src/models/User');

const BASE = 'http://localhost:5000/api';

let passed = 0;
let failed = 0;

async function api(method, p, body, token) {
  const res = await fetch(BASE + p, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = {};
  try {
    data = await res.json();
  } catch (e) {
    /* no JSON body */
  }
  return { status: res.status, data };
}

async function upload(p, token, filename, buffer) {
  const form = new FormData();
  form.append('file', new Blob([buffer]), filename);
  const res = await fetch(BASE + p, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  });
  let data = {};
  try {
    data = await res.json();
  } catch (e) {
    /* no JSON body */
  }
  return { status: res.status, data };
}

function check(name, condition, extra = '') {
  if (condition) {
    passed++;
    console.log(`  ✅ ${name}`);
  } else {
    failed++;
    console.log(`  ❌ ${name} ${extra}`);
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Repeats fn until it returns something truthy (used to wait for the background worker)
const waitFor = async (fn, ms = 25000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const value = await fn();
    if (value) return value;
    await sleep(500);
  }
  return null;
};

const PDF1 = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n');

// The newest password reset email for an address: returns the raw token from its link
const latestResetToken = async (email) => {
  const job = await waitFor(() => EmailJob.findOne({ to: email, subject: /reset/i }).sort('-_id'), 10000);
  if (!job) return null;
  const m = job.text.match(/reset-password\/([a-f0-9]{64})/);
  return m ? m[1] : null;
};

(async () => {
  let instructorToken = '';
  const courseIds = [];
  const tempEmail = `temp-instructor-${Date.now()}@test.com`;

  try {
    console.log('\n--- PHASE 8: Notifications, email queue and dashboards ---');

    const health = await api('GET', '/health');
    if (health.status !== 200) throw new Error('Server is not reachable on port 5000.');

    const inst = await api('POST', '/auth/login', { email: 'instructor@test.com', password: '123456' });
    const inst2 = await api('POST', '/auth/login', { email: 'instructor2@test.com', password: '123456' });
    const stu = await api('POST', '/auth/login', { email: 'student@test.com', password: '123456' });
    await api('POST', '/auth/register', { name: 'Second Student', email: 'student2@test.com', password: '123456' });
    const stu2 = await api('POST', '/auth/login', { email: 'student2@test.com', password: '123456' });
    const adm = await api('POST', '/auth/login', { email: 'admin@skillforge.com', password: 'Admin@12345' });
    if (!inst.data.token || !inst2.data.token || !stu.data.token || !stu2.data.token) {
      throw new Error('Test users missing. Run: node tests/smoke.js first.');
    }
    if (!adm.data.token) throw new Error('Admin missing. Run: npm run seed:admin first.');
    instructorToken = inst.data.token;
    const instructor2Token = inst2.data.token;
    const studentToken = stu.data.token;
    const student2Token = stu2.data.token;
    const adminToken = adm.data.token;

    await mongoose.connect(process.env.MONGO_URI);

    const unread = async (token) => (await api('GET', '/notifications/unread-count', null, token)).data.unreadCount;
    const stamp = Date.now();
    let r;

    // ---------- Course A: one lesson only ----------
    const titleA = `Notify Test A ${stamp}`;
    const cA = await api('POST', '/instructor/courses', {
      title: titleA, description: 'Phase 8 test', category: 'TestCategory', level: 'beginner',
    }, instructorToken);
    const courseA = cA.data.course._id;
    courseIds.push(courseA);
    const mA = await api('POST', `/instructor/courses/${courseA}/modules`, { title: 'Module' }, instructorToken);
    const lA = await api('POST', `/instructor/modules/${mA.data.module._id}/lessons`, { title: 'Only lesson', type: 'text', content: 'x' }, instructorToken);
    const lessonA = lA.data.lesson._id;
    r = await api('PATCH', `/instructor/courses/${courseA}/publish`, null, instructorToken);
    check('Test course A is published', r.status === 200);

    // ---------- Notification bell ----------
    r = await api('GET', '/notifications');
    check('Notifications need login (401)', r.status === 401);

    await api('DELETE', `/student/courses/${courseA}/enroll`, null, studentToken);
    const studentBefore = await unread(studentToken);
    const instructorBefore = await unread(instructorToken);

    r = await api('POST', `/student/courses/${courseA}/enroll`, null, studentToken);
    check('Student enrolls in course A', r.status === 201);

    const studentAfter = await unread(studentToken);
    check('The student bell goes up by 1', studentAfter === studentBefore + 1, `(${studentBefore} -> ${studentAfter})`);
    check('The instructor bell goes up by 1', (await unread(instructorToken)) === instructorBefore + 1);

    r = await api('GET', '/notifications?limit=5', null, studentToken);
    const first = r.data.notifications[0];
    check('The newest notification is the enrollment one',
      !!first && first.type === 'enrollment' && first.message.includes(titleA) && first.read === false);
    check('The list has pagination and an unread count', !!r.data.pagination && typeof r.data.unreadCount === 'number');

    // ---------- Email queue ----------
    const enrollMail = await waitFor(() => EmailJob.findOne({ to: 'student@test.com', subject: { $regex: String(stamp) } }));
    check('The enrollment email was added to the queue', !!enrollMail);
    const sentMail = enrollMail && await waitFor(async () => {
      const j = await EmailJob.findById(enrollMail._id);
      return j && j.status === 'sent' ? j : null;
    });
    check('The background worker sends it (status "sent")', !!sentMail, '(is "Email worker started" in the server terminal?)');

    // ---------- Reading notifications ----------
    r = await api('PATCH', `/notifications/${first._id}/read`, null, student2Token);
    check("Another user cannot mark someone else's notification (404)", r.status === 404);
    r = await api('PATCH', `/notifications/${first._id}/read`, null, studentToken);
    check('Marking one as read lowers the count by 1', r.status === 200 && r.data.unreadCount === studentAfter - 1);
    r = await api('PATCH', '/notifications/read-all', null, studentToken);
    check('"Mark all as read" sets the count to 0', r.status === 200 && (await unread(studentToken)) === 0);
    r = await api('DELETE', `/notifications/${first._id}`, null, student2Token);
    check("Another user cannot delete someone else's notification (404)", r.status === 404);
    r = await api('DELETE', `/notifications/${first._id}`, null, studentToken);
    check('The owner can delete a notification', r.status === 200);
    r = await api('DELETE', `/notifications/${first._id}`, null, studentToken);
    check('Deleting twice gives 404', r.status === 404);

    // ---------- Auto certificate (course A: lessons only) ----------
    r = await api('POST', `/student/lessons/${lessonA}/complete`, null, studentToken);
    check('Finishing the last lesson issues the certificate automatically',
      r.status === 200 && r.data.certificateIssued === true && r.data.progress.percent === 100, JSON.stringify(r.data));
    r = await api('GET', '/student/certificates', null, studentToken);
    check('The certificate appears in "my certificates"', r.data.certificates.some((c) => String(c.courseId) === String(courseA)));
    r = await api('GET', '/notifications?limit=50', null, studentToken);
    check('A "Certificate issued" notification arrived',
      r.data.notifications.some((n) => n.type === 'certificate' && n.message.includes(titleA)));
    const certMail = await waitFor(() => EmailJob.findOne({ to: 'student@test.com', subject: { $regex: `certificate.*${stamp}`, $options: 'i' } }));
    check('The certificate email was queued', !!certMail);
    r = await api('POST', `/student/lessons/${lessonA}/complete`, null, studentToken);
    check('Completing again does not issue a second certificate', r.status === 200 && r.data.certificateIssued === false);
    r = await api('GET', '/student/certificates', null, studentToken);
    check('There is still exactly one certificate for the course',
      r.data.certificates.filter((c) => String(c.courseId) === String(courseA)).length === 1);

    // ---------- Course B: lesson + quiz + assignment ----------
    const titleB = `Notify Test B ${stamp}`;
    const cB = await api('POST', '/instructor/courses', {
      title: titleB, description: 'Phase 8 test', category: 'TestCategory', level: 'beginner',
    }, instructorToken);
    const courseB = cB.data.course._id;
    courseIds.push(courseB);
    const mB = await api('POST', `/instructor/courses/${courseB}/modules`, { title: 'Module' }, instructorToken);
    const lB = await api('POST', `/instructor/modules/${mB.data.module._id}/lessons`, { title: 'Lesson', type: 'text', content: 'x' }, instructorToken);
    const lessonB = lB.data.lesson._id;
    const qB = await api('POST', `/instructor/courses/${courseB}/quizzes`, {
      title: 'Quiz', timeLimitMinutes: 5, passingScore: 60, maxAttempts: 3,
      questions: [{ text: 'The sky is blue.', type: 'truefalse', options: [{ text: 'True', isCorrect: true }, { text: 'False' }] }],
    }, instructorToken);
    const quizId = qB.data.quiz._id;
    const fullQuiz = (await api('GET', `/instructor/quizzes/${quizId}`, null, instructorToken)).data.quiz;
    const assignmentTitle = `Essay ${stamp}`;
    const aB = await api('POST', `/instructor/courses/${courseB}/assignments`, { title: assignmentTitle, passingMarks: 50 }, instructorToken);
    const assignmentId = aB.data.assignment._id;
    await api('PATCH', `/instructor/courses/${courseB}/publish`, null, instructorToken);

    await api('DELETE', `/student/courses/${courseB}/enroll`, null, studentToken);
    r = await api('POST', `/student/courses/${courseB}/enroll`, null, studentToken);
    check('Student enrolls in course B', r.status === 201);

    r = await api('POST', `/student/lessons/${lessonB}/complete`, null, studentToken);
    check('Lesson done, but no certificate yet (quiz and assignment missing)', r.status === 200 && r.data.certificateIssued === false);

    r = await api('POST', `/student/quizzes/${quizId}/start`, null, studentToken);
    const attemptId = r.data.attempt._id;
    const answers = fullQuiz.questions.map((q) => ({ questionId: q._id, selected: [q.options.find((o) => o.isCorrect)._id] }));
    r = await api('POST', `/student/attempts/${attemptId}/submit`, { answers }, studentToken);
    check('The quiz is passed with 100%', r.status === 200 && r.data.result.passed === true);
    r = await api('GET', `/student/courses/${courseB}/certificate/eligibility`, null, studentToken);
    check('Still no certificate (the assignment is missing)', r.data.certificate === null && r.data.eligible === false);

    r = await upload(`/student/assignments/${assignmentId}/submit`, studentToken, 'essay.pdf', PDF1);
    check('Student submits the assignment', r.status === 201);
    const submissionId = r.data.submission._id;

    // ---------- Instructor dashboard (before grading) ----------
    r = await api('GET', '/instructor/dashboard', null, instructorToken);
    check('The instructor dashboard loads with all statistics',
      r.status === 200 && r.data.stats && typeof r.data.stats.enrolledStudents === 'number' &&
      typeof r.data.stats.completionRate === 'number' && typeof r.data.stats.pendingSubmissions === 'number');
    check('It lists the pending submissions', Array.isArray(r.data.recentPending));
    let rowA = r.data.courses.find((c) => String(c.courseId) === String(courseA));
    let rowB = r.data.courses.find((c) => String(c.courseId) === String(courseB));
    check('Course A: 1 enrolled, 1 completed, 100% completion rate',
      !!rowA && rowA.enrolled === 1 && rowA.completed === 1 && rowA.completionRate === 100, JSON.stringify(rowA));
    check('Course B: 1 pending submission, quiz average 100, not completed',
      !!rowB && rowB.pendingSubmissions === 1 && rowB.averageQuizScore === 100 && rowB.completed === 0, JSON.stringify(rowB));
    check('Course A has no quiz data (average is null)', !!rowA && rowA.averageQuizScore === null);

    r = await api('GET', '/instructor/dashboard', null, studentToken);
    check('A student cannot open the instructor dashboard (403)', r.status === 403);

    // ---------- Grading: notifications and automatic certificate ----------
    r = await api('PATCH', `/instructor/submissions/${submissionId}/grade`, { marks: 30, feedback: 'Needs work' }, instructorToken);
    check('Instructor grades 30', r.status === 200);
    r = await api('GET', '/notifications?limit=50', null, studentToken);
    check('The student gets an "Assignment graded" notification with the marks',
      r.data.notifications.some((n) => n.type === 'assignment_graded' && n.message.includes('30') && n.message.includes(titleB)));
    r = await api('GET', `/student/courses/${courseB}/certificate/eligibility`, null, studentToken);
    check('A mark of 30 does not issue a certificate', r.data.certificate === null);

    r = await api('PATCH', `/instructor/submissions/${submissionId}/grade`, { marks: 80, feedback: 'Great' }, instructorToken);
    check('Instructor re-grades to 80', r.status === 200 && r.data.passed === true);
    r = await api('GET', `/student/courses/${courseB}/certificate/eligibility`, null, studentToken);
    check('Grading 80 issues the certificate automatically', !!r.data.certificate && r.data.certificate.status === 'valid');
    const gradedMail = await waitFor(() => EmailJob.findOne({ to: 'student@test.com', subject: { $regex: `graded.*${stamp}`, $options: 'i' } }));
    check('The "graded" email was queued', !!gradedMail);

    r = await api('GET', '/instructor/dashboard', null, instructorToken);
    rowB = r.data.courses.find((c) => String(c.courseId) === String(courseB));
    check('After grading: 0 pending and course B has 1 completion',
      !!rowB && rowB.pendingSubmissions === 0 && rowB.completed === 1 && rowB.completionRate === 100, JSON.stringify(rowB));

    // ---------- Enrolled students list ----------
    r = await api('GET', `/instructor/courses/${courseA}/students`, null, instructorToken);
    check('The instructor sees the enrolled students with their progress',
      r.status === 200 && r.data.count === 1 && r.data.students[0].email === 'student@test.com' &&
      r.data.students[0].progress === 100 && r.data.students[0].certified === true, JSON.stringify(r.data));
    r = await api('GET', `/instructor/courses/${courseA}/students`, null, instructor2Token);
    check("Another instructor cannot see someone else's students (403)", r.status === 403);
    r = await api('GET', `/instructor/courses/${courseA}/students`, null, studentToken);
    check('A student cannot use the students list (403)', r.status === 403);

    // ---------- Admin: statistics ----------
    r = await api('GET', '/admin/stats', null, adminToken);
    check('Admin statistics load',
      r.status === 200 && r.data.stats.users.total >= 4 && r.data.stats.courses.published >= 2 &&
      r.data.stats.enrollments.total >= 2 && r.data.stats.certificates.valid >= 2 && Array.isArray(r.data.stats.topCourses), JSON.stringify(r.data.stats));
    r = await api('GET', '/admin/stats', null, studentToken);
    check('A student cannot open admin statistics (403)', r.status === 403);
    r = await api('GET', '/admin/stats', null, instructorToken);
    check('An instructor cannot open admin statistics (403)', r.status === 403);

    // ---------- Admin: users ----------
    r = await api('GET', '/admin/users?search=student@test.com', null, adminToken);
    check('Admin can search users', r.status === 200 && r.data.users.some((u) => u.email === 'student@test.com') && !!r.data.pagination);
    r = await api('GET', '/admin/users?role=student&limit=1', null, adminToken);
    check('Role filter and page size work', r.status === 200 && r.data.users.length <= 1 && r.data.pagination.limit === 1);

    const reg = await api('POST', '/auth/register', { name: 'Temp Instructor', email: tempEmail, password: '123456', role: 'instructor' });
    check('A new instructor registers (not approved)', reg.status === 201 && reg.data.user.isApproved === false);
    r = await api('PATCH', `/admin/instructors/${reg.data.user.id}/approve`, null, adminToken);
    check('Admin approves the instructor', r.status === 200);
    r = await api('GET', '/notifications', null, reg.data.token);
    check('The instructor gets an "Account approved" notification', r.data.notifications.some((n) => n.type === 'instructor_approved'));
    const approvedMail = await waitFor(() => EmailJob.findOne({ to: tempEmail, subject: /approved/i }));
    check('The approval email was queued', !!approvedMail);

    // ---------- Admin: suspend and activate ----------
    r = await api('PATCH', `/admin/users/${stu2.data.user.id}/status`, { isActive: false }, studentToken);
    check('A student cannot suspend users (403)', r.status === 403);
    r = await api('PATCH', `/admin/users/${stu2.data.user.id}/status`, { isActive: 'no' }, adminToken);
    check('A non-boolean value is rejected (400)', r.status === 400);
    r = await api('PATCH', `/admin/users/${adm.data.user.id}/status`, { isActive: false }, adminToken);
    check('An admin account cannot be suspended (403)', r.status === 403);
    r = await api('PATCH', `/admin/users/${stu2.data.user.id}/status`, { isActive: false }, adminToken);
    check('Admin suspends a student', r.status === 200 && r.data.user.isActive === false);
    r = await api('POST', '/auth/login', { email: 'student2@test.com', password: '123456' });
    check('A suspended user cannot log in (403)', r.status === 403);
    r = await api('GET', '/auth/me', null, student2Token);
    check('A suspended user cannot use an old token either (403)', r.status === 403);
    r = await api('PATCH', `/admin/users/${stu2.data.user.id}/status`, { isActive: true }, adminToken);
    check('Admin activates the student again', r.status === 200 && r.data.user.isActive === true);
    r = await api('POST', '/auth/login', { email: 'student2@test.com', password: '123456' });
    check('The student can log in again', r.status === 200);

    // ---------- Admin: courses ----------
    r = await api('GET', `/admin/courses?search=${stamp}`, null, adminToken);
    check('Admin lists courses with student counts',
      r.status === 200 && r.data.courses.length === 2 && r.data.courses.every((c) => c.studentCount === 1 && c.instructor && c.instructor.name));
    r = await api('GET', '/admin/courses', null, studentToken);
    check('A student cannot list admin courses (403)', r.status === 403);
    r = await api('PATCH', `/admin/courses/${courseA}/status`, { status: 'deleted' }, adminToken);
    check('An invalid course status is rejected (400)', r.status === 400);

    const bellBefore = await unread(instructorToken);
    r = await api('PATCH', `/admin/courses/${courseA}/status`, { status: 'archived' }, adminToken);
    check('Admin archives a course', r.status === 200 && r.data.course.status === 'archived');
    check('The instructor is notified about it', (await unread(instructorToken)) === bellBefore + 1);
    r = await api('GET', `/courses/${courseA}`);
    check('An archived course disappears from the public catalog (404)', r.status === 404);
    r = await api('PATCH', `/admin/courses/${courseA}/status`, { status: 'published' }, adminToken);
    check('Admin can publish it again', r.status === 200 && r.data.course.status === 'published');

    // ---------- Admin: email log ----------
    r = await api('GET', '/admin/emails', null, adminToken);
    check('Admin sees the email log with status counts',
      r.status === 200 && typeof r.data.counts.sent === 'number' && r.data.emails.length > 0);
    check('The email log never shows message bodies or reset links',
      !JSON.stringify(r.data).includes('reset-password') && r.data.emails.every((e) => !('text' in e) && !('html' in e)));
    r = await api('GET', '/admin/emails', null, studentToken);
    check('A student cannot see the email log (403)', r.status === 403);

    // ---------- Forgot password ----------
    const unknown = `nobody-${stamp}@test.com`;
    r = await api('POST', '/auth/forgot-password', { email: unknown });
    check('Unknown email: same generic answer (200)', r.status === 200 && r.data.success === true);
    check('Unknown email: no email is sent', (await EmailJob.countDocuments({ to: unknown })) === 0);
    r = await api('POST', '/auth/forgot-password', {});
    check('Missing email is rejected (400)', r.status === 400);

    r = await api('POST', '/auth/forgot-password', { email: 'student2@test.com' });
    check('Known email: same generic answer (200)', r.status === 200 && r.data.success === true);
    const token1 = await latestResetToken('student2@test.com');
    check('The reset email was queued with a 64-character token', !!token1);

    r = await api('POST', `/auth/reset-password/${token1}`, { password: '123' });
    check('A too-short new password is rejected (400)', r.status === 400);
    r = await api('POST', `/auth/reset-password/${'a'.repeat(64)}`, { password: 'newpass456' });
    check('An unknown token is rejected (400)', r.status === 400);
    r = await api('POST', `/auth/reset-password/${token1}`, { password: 'newpass456' });
    check('A valid token resets the password', r.status === 200);
    r = await api('POST', '/auth/login', { email: 'student2@test.com', password: '123456' });
    check('The old password stops working (401)', r.status === 401);
    r = await api('POST', '/auth/login', { email: 'student2@test.com', password: 'newpass456' });
    check('The new password works', r.status === 200);
    r = await api('POST', `/auth/reset-password/${token1}`, { password: 'another789' });
    check('A reset link works only once (400)', r.status === 400);

    r = await api('POST', '/auth/forgot-password', { email: 'student2@test.com' });
    const token2 = await latestResetToken('student2@test.com');
    await User.updateOne({ email: 'student2@test.com' }, { resetPasswordExpires: new Date(Date.now() - 60000) });
    r = await api('POST', `/auth/reset-password/${token2}`, { password: 'another789' });
    check('An expired link is rejected (400)', r.status === 400);

    r = await api('POST', '/auth/forgot-password', { email: 'student2@test.com' });
    const token3 = await latestResetToken('student2@test.com');
    r = await api('POST', `/auth/reset-password/${token3}`, { password: '123456' });
    check('The password is set back to the test password', r.status === 200);
    const stored = await User.findOne({ email: 'student2@test.com' }).select('+resetPasswordToken');
    check('After a reset no token stays in the database', !stored.resetPasswordToken);
  } catch (err) {
    failed++;
    console.log('\n❌ Test stopped:', err.message);
  } finally {
    try {
      if (mongoose.connection.readyState === 1) {
        // Certificates protect their course from deletion, so remove them first
        await Certificate.deleteMany({ course: { $in: courseIds } });
        await User.deleteOne({ email: tempEmail });
        // Make sure the shared test student can log in again with the normal password
        const s2 = await User.findOne({ email: 'student2@test.com' });
        if (s2) {
          s2.password = '123456';
          s2.isActive = true;
          await s2.save();
        }
      }
    } catch (e) {
      console.log('  (cleanup problem:', e.message, ')');
    }
    for (const id of courseIds) {
      await api('DELETE', `/instructor/courses/${id}`, null, instructorToken);
    }
    await mongoose.disconnect();
  }

  console.log(`\nResult: ${passed} passed, ${failed} failed\n`);
  process.exit(failed ? 1 : 0);
})();
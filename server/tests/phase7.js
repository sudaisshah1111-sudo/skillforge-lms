require('dotenv').config();
const mongoose = require('mongoose');
const Certificate = require('../src/models/Certificate');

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
    
  }
  return { status: res.status, data };
}

async function download(p, token) {
  const res = await fetch(BASE + p, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  const body = Buffer.from(await res.arrayBuffer());
  return { status: res.status, contentType: res.headers.get('content-type') || '', body };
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

const PDF1 = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n');

const answersFor = (fullQuiz, correct) =>
  fullQuiz.questions.map((q) => ({
    questionId: q._id,
    selected: [q.options.find((o) => o.isCorrect === correct)._id],
  }));

(async () => {
  let instructorToken = '';
  let courseId = '';

  try {
    console.log('\n--- PHASE 7: Certificates and verification ---');

    const health = await api('GET', '/health');
    if (health.status !== 200) throw new Error('Server is not reachable on port 5000.');

    const inst = await api('POST', '/auth/login', { email: 'instructor@test.com', password: '123456' });
    const stu = await api('POST', '/auth/login', { email: 'student@test.com', password: '123456' });
    await api('POST', '/auth/register', { name: 'Second Student', email: 'student2@test.com', password: '123456' });
    const stu2 = await api('POST', '/auth/login', { email: 'student2@test.com', password: '123456' });
    const adm = await api('POST', '/auth/login', { email: 'admin@skillforge.com', password: 'Admin@12345' });
    if (!inst.data.token || !stu.data.token || !stu2.data.token) {
      throw new Error('Test users missing. Run: node tests/smoke.js first.');
    }
    if (!adm.data.token) throw new Error('Admin missing. Run: npm run seed:admin first.');
    instructorToken = inst.data.token;
    const studentToken = stu.data.token;
    const student2Token = stu2.data.token;
    const adminToken = adm.data.token;
    const studentName = stu.data.user.name;

    
    const courseTitle = `Certificate Test Course ${Date.now()}`;
    const c = await api('POST', '/instructor/courses', {
      title: courseTitle, description: 'Phase 7 test', category: 'TestCategory', level: 'beginner',
    }, instructorToken);
    courseId = c.data.course._id;
    const m = await api('POST', `/instructor/courses/${courseId}/modules`, { title: 'Module' }, instructorToken);
    const l = await api('POST', `/instructor/modules/${m.data.module._id}/lessons`, {
      title: 'Lesson 1', type: 'text', content: 'x',
    }, instructorToken);
    const lessonId = l.data.lesson._id;
    await api('PATCH', `/instructor/courses/${courseId}/publish`, null, instructorToken);

    const q = await api('POST', `/instructor/courses/${courseId}/quizzes`, {
      title: 'Final Quiz', timeLimitMinutes: 5, passingScore: 60, maxAttempts: 3,
      questions: [{ text: 'The sky is blue.', type: 'truefalse', options: [{ text: 'True', isCorrect: true }, { text: 'False' }] }],
    }, instructorToken);
    const quizId = q.data.quiz._id;
    const fullQuiz = (await api('GET', `/instructor/quizzes/${quizId}`, null, instructorToken)).data.quiz;

    const a = await api('POST', `/instructor/courses/${courseId}/assignments`, { title: 'Essay', passingMarks: 50 }, instructorToken);
    const assignmentId = a.data.assignment._id;

    await api('DELETE', `/student/courses/${courseId}/enroll`, null, studentToken);
    let r = await api('POST', `/student/courses/${courseId}/enroll`, null, studentToken);
    check('Student enrolls in the test course', r.status === 201);

   
    r = await api('GET', `/student/courses/${courseId}/certificate/eligibility`, null, studentToken);
    check('At the start the student is not eligible', r.status === 200 && r.data.eligible === false);
    check('All three requirements are listed as unmet', r.data.reasons.length === 3);
    check('Eligibility counts 1 quiz and 1 assignment', r.data.details.quizzes.total === 1 && r.data.details.assignments.total === 1);

    r = await api('POST', `/student/courses/${courseId}/certificate`, null, studentToken);
    check('Claiming a certificate too early is rejected (403)', r.status === 403);

    r = await api('GET', `/student/courses/${courseId}/certificate/eligibility`, null, student2Token);
    check('A student who is not enrolled cannot check eligibility (403)', r.status === 403);

    
    r = await api('GET', '/verify/SF-AAAA-BBBB-CCCC-DDDD');
    check('An unknown but well-formed ID is invalid (404)', r.status === 404 && r.data.status === 'invalid');
    r = await api('GET', '/verify/12345');
    check('A badly formatted ID is invalid (404)', r.status === 404 && r.data.status === 'invalid');

    
    r = await api('POST', `/student/lessons/${lessonId}/complete`, null, studentToken);
    check('Student completes the lesson', r.status === 200 && r.data.progress.percent === 100);

    r = await api('POST', `/student/quizzes/${quizId}/start`, null, studentToken);
    const attempt1 = r.data.attempt._id;
    r = await api('POST', `/student/attempts/${attempt1}/submit`, { answers: answersFor(fullQuiz, false) }, studentToken);
    check('Failing the quiz (0%)', r.status === 200 && r.data.result.passed === false);
    r = await api('GET', `/student/courses/${courseId}/certificate/eligibility`, null, studentToken);
    check('A failed quiz does not count', r.data.details.quizzes.done === false && r.data.eligible === false);

    r = await api('POST', `/student/quizzes/${quizId}/start`, null, studentToken);
    const attempt2 = r.data.attempt._id;
    r = await api('POST', `/student/attempts/${attempt2}/submit`, { answers: answersFor(fullQuiz, true) }, studentToken);
    check('Passing the quiz on the second attempt', r.status === 200 && r.data.result.passed === true);
    r = await api('GET', `/student/courses/${courseId}/certificate/eligibility`, null, studentToken);
    check('Lessons and quiz done, assignment still missing',
      r.data.details.lessons.done && r.data.details.quizzes.done && !r.data.details.assignments.done && !r.data.eligible);

    r = await upload(`/student/assignments/${assignmentId}/submit`, studentToken, 'essay.pdf', PDF1);
    check('Student submits the assignment', r.status === 201);
    const submissionId = r.data.submission._id;
    r = await api('GET', `/student/courses/${courseId}/certificate/eligibility`, null, studentToken);
    check('An ungraded assignment does not count', r.data.details.assignments.done === false);

    r = await api('PATCH', `/instructor/submissions/${submissionId}/grade`, { marks: 30, feedback: 'Needs work' }, instructorToken);
    check('Instructor grades 30 (below the passing mark of 50)', r.status === 200 && r.data.passed === false);
    r = await api('GET', `/student/courses/${courseId}/certificate/eligibility`, null, studentToken);
    check('A mark below the passing mark does not count', r.data.details.assignments.done === false && r.data.eligible === false);

    r = await api('PATCH', `/instructor/submissions/${submissionId}/grade`, { marks: 80, feedback: 'Much better' }, instructorToken);
    check('Instructor re-grades to 80', r.status === 200 && r.data.passed === true);
    r = await api('GET', `/student/courses/${courseId}/certificate/eligibility`, null, studentToken);
    check('Now the student is eligible', r.data.eligible === true && r.data.reasons.length === 0);

    r = await api('POST', `/student/courses/${courseId}/certificate`, null, student2Token);
    check('Another student cannot claim this certificate (403)', r.status === 403);

    r = await api('POST', `/student/courses/${courseId}/certificate`, null, studentToken);
       check('The certificate is issued automatically (200 or 201)', r.status === 201 || r.status === 200, JSON.stringify(r.data));
    const cert = r.data.certificate || {};
    const certId = cert.certificateId;
    check('The ID is random and well formed', /^SF(-[A-HJ-NP-Z2-9]{4}){4}$/.test(certId || ''));
    check('The certificate holds the right names',
      cert.studentName === studentName && cert.courseTitle === courseTitle && cert.status === 'valid');

    r = await api('POST', `/student/courses/${courseId}/certificate`, null, studentToken);
    check('Claiming again returns the same certificate (200)', r.status === 200 && r.data.certificate.certificateId === certId);

    r = await api('GET', `/student/courses/${courseId}/certificate/eligibility`, null, studentToken);
    check('Eligibility now shows the issued certificate', !!r.data.certificate && r.data.certificate.certificateId === certId);

    r = await api('GET', '/student/certificates', null, studentToken);
    check('"My certificates" lists it', r.status === 200 && r.data.certificates.some((x) => x.certificateId === certId));

   
    let d = await download(`/student/certificates/${certId}/pdf`, studentToken);
    check('The owner downloads a real PDF',
      d.status === 200 && d.contentType.includes('application/pdf') && d.body.slice(0, 4).toString() === '%PDF' && d.body.length > 2000);

    d = await download(`/student/certificates/${certId}/pdf`, student2Token);
    check("Another student cannot download it (404)", d.status === 404);
    d = await download(`/student/certificates/${certId}/pdf`, null);
    check('Download without login gives 401', d.status === 401);
    d = await download(`/student/certificates/${certId}/pdf`, instructorToken);
    check('An instructor token cannot use the student download route (403)', d.status === 403);

   
    r = await api('GET', `/verify/${certId}`);
    check('Anyone can verify it without logging in (valid)', r.status === 200 && r.data.status === 'valid');
    check('Verification shows the certificate details',
      r.data.certificate.studentName === studentName && r.data.certificate.courseTitle === courseTitle);
    check('Verification does not expose emails or internal ids',
      !JSON.stringify(r.data).includes('@') && !('_id' in r.data.certificate));

    r = await api('GET', `/verify/${certId.toLowerCase()}`);
    check('Verification accepts lower case IDs', r.status === 200 && r.data.status === 'valid');

    // ---------- Revoking ----------
    r = await api('PATCH', `/admin/certificates/${certId}/revoke`, { reason: 'Test' }, studentToken);
    check('A student cannot revoke (403)', r.status === 403);
    r = await api('PATCH', `/admin/certificates/${certId}/revoke`, { reason: 'Test' }, instructorToken);
    check('An instructor cannot revoke (403)', r.status === 403);
    r = await api('PATCH', `/admin/certificates/${certId}/revoke`, { reason: 'Test' });
    check('Revoking without login gives 401', r.status === 401);

    r = await api('GET', '/admin/certificates', null, adminToken);
    check('Admin lists certificates', r.status === 200 && r.data.certificates.some((x) => x.certificateId === certId));
    check('The admin list shows the student email',
      r.data.certificates.find((x) => x.certificateId === certId).studentEmail === 'student@test.com');

    r = await api('PATCH', `/admin/certificates/${certId}/revoke`, { reason: 'Issued by mistake' }, adminToken);
    check('Admin revokes the certificate', r.status === 200 && r.data.certificate.status === 'revoked');

    r = await api('PATCH', `/admin/certificates/${certId}/revoke`, { reason: 'Again' }, adminToken);
    check('Revoking twice is rejected (409)', r.status === 409);

    r = await api('GET', `/verify/${certId}`);
    check('Verification now says revoked', r.status === 200 && r.data.status === 'revoked');
    check('The revoke reason stays private', !JSON.stringify(r.data).includes('Issued by mistake'));

    d = await download(`/student/certificates/${certId}/pdf`, studentToken);
    check('A revoked certificate cannot be downloaded (403)', d.status === 403);

    r = await api('POST', `/student/courses/${courseId}/certificate`, null, studentToken);
    check('A revoked certificate cannot be claimed again (403)', r.status === 403);

    r = await api('GET', '/admin/certificates?status=revoked', null, adminToken);
    check('Admin can filter revoked certificates', r.data.certificates.some((x) => x.certificateId === certId));

   
    r = await api('DELETE', `/instructor/courses/${courseId}`, null, instructorToken);
    check('A course with issued certificates cannot be deleted (409)', r.status === 409);
    r = await api('PATCH', `/instructor/courses/${courseId}/archive`, null, instructorToken);
    check('It can be archived instead', r.status === 200);
  } catch (err) {
    failed++;
    console.log('\n❌ Test stopped:', err.message);
  } finally {
   
    if (courseId) {
      try {
        await mongoose.connect(process.env.MONGO_URI);
        await Certificate.deleteMany({ course: courseId });
      } catch (e) {
        console.log('  (could not remove test certificates:', e.message, ')');
      } finally {
        await mongoose.disconnect();
      }
      await api('DELETE', `/instructor/courses/${courseId}`, null, instructorToken);
    }
  }

  console.log(`\nResult: ${passed} passed, ${failed} failed\n`);
  process.exit(failed ? 1 : 0);
})();
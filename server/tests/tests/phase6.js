const fs = require('fs');
const path = require('path');

const SERVER = 'http://localhost:5000';
const BASE = `${SERVER}/api`;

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
  return { status: res.status, body };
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
const PDF2 = Buffer.from('%PDF-1.4\n%second version of the file\n%%EOF\n');
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('fake png body')]);
const ZIP = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.alloc(20)]);
const BIG = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(6 * 1024 * 1024)]);

const uploadDir = path.join(__dirname, '..', 'uploads', 'submissions');
const countFiles = () => (fs.existsSync(uploadDir) ? fs.readdirSync(uploadDir).length : 0);

(async () => {
  let instructorToken = '';
  let courseId = '';
  const filesBefore = countFiles();

  try {
    console.log('\n--- PHASE 6: Assignments and secure uploads ---');

    const health = await api('GET', '/health');
    if (health.status !== 200) throw new Error('Server is not reachable on port 5000.');

    const inst = await api('POST', '/auth/login', { email: 'instructor@test.com', password: '123456' });
    const inst2 = await api('POST', '/auth/login', { email: 'instructor2@test.com', password: '123456' });
    const stu = await api('POST', '/auth/login', { email: 'student@test.com', password: '123456' });
    await api('POST', '/auth/register', { name: 'Second Student', email: 'student2@test.com', password: '123456' });
    const stu2 = await api('POST', '/auth/login', { email: 'student2@test.com', password: '123456' });
    if (!inst.data.token || !inst2.data.token || !stu.data.token || !stu2.data.token) {
      throw new Error('Test users missing. Run: node tests/smoke.js first.');
    }
    instructorToken = inst.data.token;
    const instructor2Token = inst2.data.token;
    const studentToken = stu.data.token;
    const student2Token = stu2.data.token;

    
    const c = await api('POST', '/instructor/courses', {
      title: `Assignment Test Course ${Date.now()}`, description: 'Phase 6 test', category: 'TestCategory', level: 'beginner',
    }, instructorToken);
    courseId = c.data.course._id;
    const m = await api('POST', `/instructor/courses/${courseId}/modules`, { title: 'Module' }, instructorToken);
    await api('POST', `/instructor/modules/${m.data.module._id}/lessons`, { title: 'L1', type: 'text', content: 'x' }, instructorToken);
    await api('PATCH', `/instructor/courses/${courseId}/publish`, null, instructorToken);

   
    let r = await api('POST', `/instructor/courses/${courseId}/assignments`, { title: 'Bad', passingMarks: 150 }, instructorToken);
    check('Passing marks above 100 is rejected (400)', r.status === 400);

    r = await api('POST', `/instructor/courses/${courseId}/assignments`, { title: 'Nope' }, studentToken);
    check('A student cannot create assignments (403)', r.status === 403);

    r = await api('POST', `/instructor/courses/${courseId}/assignments`, { title: 'Nope' }, instructor2Token);
    check("Another instructor cannot add an assignment to someone else's course (403)", r.status === 403);

    r = await api('POST', `/instructor/courses/${courseId}/assignments`, {
      title: 'Essay', description: 'Write a short essay.', passingMarks: 50,
    }, instructorToken);
    check('Instructor creates an assignment (201)', r.status === 201, JSON.stringify(r.data));
    const assignmentId = r.data.assignment._id;

    r = await api('GET', `/instructor/courses/${courseId}/assignments`, null, instructorToken);
    check('Assignment list shows 0 submissions', r.status === 200 && r.data.assignments[0].submissionCount === 0);

    
    await api('DELETE', `/student/courses/${courseId}/enroll`, null, studentToken);
    r = await upload(`/student/assignments/${assignmentId}/submit`, studentToken, 'work.pdf', PDF1);
    check('Not enrolled: cannot submit (403)', r.status === 403);

    r = await api('POST', `/student/courses/${courseId}/enroll`, null, studentToken);
    check('Student enrolls', r.status === 201);

    r = await upload(`/student/assignments/${assignmentId}/submit`, instructorToken, 'work.pdf', PDF1);
    check('An instructor token cannot use the student upload route (403)', r.status === 403);

    r = await upload(`/student/assignments/${assignmentId}/submit`, null, 'work.pdf', PDF1);
    check('Upload without login gives 401', r.status === 401);

    r = await api('GET', `/student/courses/${courseId}/assignments`, null, studentToken);
    check('Student sees the assignment with no submission yet',
      r.status === 200 && r.data.assignments.length === 1 && r.data.assignments[0].submission === null);

    r = await api('POST', `/student/assignments/${assignmentId}/submit`, {}, studentToken);
    check('Submitting without a file is rejected (400)', r.status === 400);

    r = await upload(`/student/assignments/${assignmentId}/submit`, studentToken, 'notes.txt', Buffer.from('plain text'));
    check('A .txt file is rejected (400)', r.status === 400);

    r = await upload(`/student/assignments/${assignmentId}/submit`, studentToken, 'fake.pdf', Buffer.from('this is not really a pdf'));
    check('A text file renamed to .pdf is rejected (400)', r.status === 400);

    r = await upload(`/student/assignments/${assignmentId}/submit`, studentToken, 'sneaky.pdf', ZIP);
    check('ZIP content named .pdf is rejected (400)', r.status === 400);

    r = await upload(`/student/assignments/${assignmentId}/submit`, studentToken, 'huge.pdf', BIG);
    check('A file above 5 MB is rejected (413)', r.status === 413, `(status ${r.status})`);

  
    r = await upload(`/student/assignments/${assignmentId}/submit`, studentToken, 'my<report>.pdf', PDF1);
    check('A valid PDF is accepted (201)', r.status === 201, JSON.stringify(r.data));
    const submissionId = r.data.submission && r.data.submission._id;
    check('The file name is sanitized', !!r.data.submission && !/[<>/\\]/.test(r.data.submission.originalName));
    check('The stored file name is never exposed', !JSON.stringify(r.data).includes('storedName'));
    check('The file type is detected from content', r.data.submission.mimeType === 'application/pdf');

    r = await upload(`/student/assignments/${assignmentId}/submit`, studentToken, 'work-v2.pdf', PDF2);
    check('Uploading again replaces the file (200)', r.status === 200 && r.data.submission._id === submissionId);

   
    let d = await download(`/student/submissions/${submissionId}/file`, studentToken);
    check('The student can download their own file (new version)', d.status === 200 && d.body.equals(PDF2));

    d = await download(`/student/submissions/${submissionId}/file`, student2Token);
    check("Another student cannot download someone else's file (404)", d.status === 404);

    d = await download(`/student/submissions/${submissionId}/file`, null);
    check('Download without login gives 401', d.status === 401);

    d = await download(`/instructor/submissions/${submissionId}/file`, instructorToken);
    check('The course instructor can download the file', d.status === 200 && d.body.equals(PDF2));

    d = await download(`/instructor/submissions/${submissionId}/file`, instructor2Token);
    check("Another instructor cannot download the file (403)", d.status === 403);

    d = await download(`/instructor/submissions/${submissionId}/file`, studentToken);
    check('A student cannot use the instructor download route (403)', d.status === 403);

    const direct = await fetch(`${SERVER}/uploads/submissions/anything.pdf`);
    check('The uploads folder is not publicly served (404)', direct.status === 404);

   
    r = await api('GET', `/instructor/assignments/${assignmentId}/submissions`, null, instructorToken);
    check('Instructor lists exactly 1 submission with student details',
      r.status === 200 && r.data.submissions.length === 1 && r.data.submissions[0].student.email === 'student@test.com');
    check('The submission list does not expose stored file names', !JSON.stringify(r.data).includes('storedName'));

    r = await api('GET', `/instructor/assignments/${assignmentId}/submissions`, null, instructor2Token);
    check("Another instructor cannot list someone else's submissions (403)", r.status === 403);

    r = await api('PATCH', `/instructor/submissions/${submissionId}/grade`, { marks: 101 }, instructorToken);
    check('Marks above 100 are rejected (400)', r.status === 400);
    r = await api('PATCH', `/instructor/submissions/${submissionId}/grade`, { marks: -5 }, instructorToken);
    check('Negative marks are rejected (400)', r.status === 400);
    r = await api('PATCH', `/instructor/submissions/${submissionId}/grade`, { marks: 'abc' }, instructorToken);
    check('Non-numeric marks are rejected (400)', r.status === 400);

    r = await api('PATCH', `/instructor/submissions/${submissionId}/grade`, { marks: 80 }, studentToken);
    check('A student cannot grade (403)', r.status === 403);
    r = await api('PATCH', `/instructor/submissions/${submissionId}/grade`, { marks: 80 }, instructor2Token);
    check("Another instructor cannot grade someone else's student (403)", r.status === 403);

    r = await api('PATCH', `/instructor/submissions/${submissionId}/grade`, { marks: 80, feedback: 'Good work!' }, instructorToken);
    check('Instructor grades the submission (80 marks, passes)',
      r.status === 200 && r.data.submission.marks === 80 && r.data.submission.status === 'graded' && r.data.passed === true);

   
    r = await api('GET', `/student/assignments/${assignmentId}/submission`, null, studentToken);
    check('The student sees marks and feedback',
      r.status === 200 && r.data.submission.marks === 80 && r.data.submission.feedback === 'Good work!' && r.data.passed === true);

    r = await api('GET', `/student/assignments/${assignmentId}/submission`, null, student2Token);
    check('Another student has no submission here (404)', r.status === 404);

    r = await api('GET', `/student/courses/${courseId}/assignments`, null, studentToken);
    check('The assignment list shows the grade',
      r.data.assignments[0].submission.status === 'graded' && r.data.assignments[0].submission.passed === true);

    r = await upload(`/student/assignments/${assignmentId}/submit`, studentToken, 'again.pdf', PDF1);
    check('A graded submission cannot be replaced (409)', r.status === 409);

   
    r = await api('POST', `/instructor/courses/${courseId}/assignments`, {
      title: 'Closed Task', dueDate: '2020-01-01T00:00:00.000Z',
    }, instructorToken);
    const closedId = r.data.assignment._id;
    r = await upload(`/student/assignments/${closedId}/submit`, studentToken, 'late.pdf', PDF1);
    check('Submitting after the deadline is rejected (403)', r.status === 403);

    
    r = await api('POST', `/instructor/courses/${courseId}/assignments`, { title: 'Image Task' }, instructorToken);
    const imageId = r.data.assignment._id;
    r = await upload(`/student/assignments/${imageId}/submit`, studentToken, 'photo.png', PNG);
    check('A PNG image is accepted', r.status === 201 && r.data.submission.mimeType === 'image/png');

    r = await api('POST', `/instructor/courses/${courseId}/assignments`, { title: 'Project Task' }, instructorToken);
    const zipId = r.data.assignment._id;
    r = await upload(`/student/assignments/${zipId}/submit`, studentToken, 'project.zip', ZIP);
    check('A ZIP file is accepted', r.status === 201 && r.data.submission.mimeType === 'application/zip');

   
    r = await api('DELETE', `/instructor/assignments/${assignmentId}`, null, instructor2Token);
    check("Another instructor cannot delete someone else's assignment (403)", r.status === 403);

    r = await api('DELETE', `/instructor/assignments/${assignmentId}`, null, instructorToken);
    check('Instructor deletes the assignment', r.status === 200);

    r = await api('GET', `/student/assignments/${assignmentId}/submission`, null, studentToken);
    check('Its submission is gone (404)', r.status === 404);

    d = await download(`/student/submissions/${submissionId}/file`, studentToken);
    check('Its file can no longer be downloaded (404)', d.status === 404);
  } catch (err) {
    failed++;
    console.log('\n❌ Test stopped:', err.message);
  } finally {
    if (courseId) await api('DELETE', `/instructor/courses/${courseId}`, null, instructorToken);
  }

  check('No leftover files remain in the uploads folder after cleanup', countFiles() === filesBefore,
    `(before: ${filesBefore}, after: ${countFiles()})`);

  console.log(`\nResult: ${passed} passed, ${failed} failed\n`);
  process.exit(failed ? 1 : 0);
})();
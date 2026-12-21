const BASE = 'http://localhost:5000/api';

let passed = 0;
let failed = 0;

async function api(method, path, body, token) {
  const res = await fetch(BASE + path, {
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

function check(name, condition, extra = '') {
  if (condition) {
    passed++;
    console.log(`  ✅ ${name}`);
  } else {
    failed++;
    console.log(`  ❌ ${name} ${extra}`);
  }
}


async function buildCourse(instructorToken, title, sequentialUnlock, lessonCount) {
  const c = await api('POST', '/instructor/courses', {
    title, description: 'Phase 4 test course', category: 'TestCategory', level: 'beginner', sequentialUnlock,
  }, instructorToken);
  const courseId = c.data.course._id;
  const m = await api('POST', `/instructor/courses/${courseId}/modules`, { title: 'Module' }, instructorToken);
  const lessonIds = [];
  for (let i = 1; i <= lessonCount; i++) {
    const l = await api('POST', `/instructor/modules/${m.data.module._id}/lessons`, {
      title: `Lesson ${i}`, type: 'text', content: `Content ${i}`,
    }, instructorToken);
    lessonIds.push(l.data.lesson._id);
  }
  await api('PATCH', `/instructor/courses/${courseId}/publish`, null, instructorToken);
  return { courseId, lessonIds };
}

(async () => {
  const courseIds = [];
  let instructorToken = '';
  let studentToken = '';

  try {
    console.log('\n--- PHASE 4: Learning experience and progress ---');

    const health = await api('GET', '/health');
    if (health.status !== 200) throw new Error('Server is not reachable on port 5000.');

    const inst = await api('POST', '/auth/login', { email: 'instructor@test.com', password: '123456' });
    const stu = await api('POST', '/auth/login', { email: 'student@test.com', password: '123456' });
    if (!inst.data.token || !stu.data.token) throw new Error('Test users missing. Run: node tests/smoke.js first.');
    instructorToken = inst.data.token;
    studentToken = stu.data.token;

    const stamp = Date.now();
    const A = await buildCourse(instructorToken, `Sequential Course ${stamp}`, true, 3);
    courseIds.push(A.courseId);
    const [l1, l2, l3] = A.lessonIds;

    
    let r = await api('GET', `/student/courses/${A.courseId}/learn`, null, studentToken);
    check('Not enrolled: learn data blocked (403)', r.status === 403);
    r = await api('GET', `/student/lessons/${l1}`, null, studentToken);
    check('Not enrolled: lesson content blocked (403)', r.status === 403);
    r = await api('POST', `/student/lessons/${l1}/complete`, null, studentToken);
    check('Not enrolled: cannot mark complete (403)', r.status === 403);

    await api('DELETE', `/student/courses/${A.courseId}/enroll`, null, studentToken);
    r = await api('POST', `/student/courses/${A.courseId}/enroll`, null, studentToken);
    check('Student enrolls in the sequential course', r.status === 201);

    
    r = await api('GET', `/student/courses/${A.courseId}/learn`, null, studentToken);
    const flat = r.data.syllabus ? r.data.syllabus[0].lessons : [];
    check('Progress starts at 0%', r.data.progress && r.data.progress.percent === 0);
    check('Only lesson 1 is unlocked', flat.length === 3 && !flat[0].locked && flat[1].locked && flat[2].locked);
    check('Resume points to lesson 1', r.data.resumeLessonId === l1);

    r = await api('GET', `/student/lessons/${l3}`, null, studentToken);
    check('Locked lesson content is blocked (403)', r.status === 403);
    r = await api('POST', `/student/lessons/${l2}/complete`, null, studentToken);
    check('Cannot complete a locked lesson (403)', r.status === 403);

    r = await api('GET', `/student/lessons/${l1}`, null, studentToken);
    check('Lesson 1 content is returned', r.status === 200 && r.data.lesson.content === 'Content 1');
    check('Lesson 1 has a next lesson and no previous', r.data.nextLessonId === l2 && r.data.prevLessonId === null);

    r = await api('POST', `/student/lessons/${l1}/complete`, null, studentToken);
    check('Completing lesson 1 gives 33%', r.status === 200 && r.data.progress.percent === 33);
    r = await api('POST', `/student/lessons/${l1}/complete`, null, studentToken);
    check('Completing twice does not double count', r.data.progress.completed === 1);

    
    r = await api('GET', `/student/lessons/${l2}`, null, studentToken);
    check('Lesson 2 is now unlocked', r.status === 200);
    r = await api('GET', `/student/courses/${A.courseId}/learn`, null, studentToken);
    check('Resume returns the last viewed lesson (lesson 2)', r.data.resumeLessonId === l2);

    await api('POST', `/student/lessons/${l2}/complete`, null, studentToken);
    r = await api('POST', `/student/lessons/${l3}/complete`, null, studentToken);
    check('Finishing all lessons gives 100%', r.status === 200 && r.data.progress.percent === 100);

    r = await api('GET', '/student/my-courses', null, studentToken);
    const entry = r.data.courses && r.data.courses.find((c) => c.course._id === A.courseId);
    check('My Courses shows 100% and 3/3 lessons', !!entry && entry.progress === 100 && entry.completedLessons === 3);

  
    r = await api('GET', `/student/lessons/${l1}`, null, instructorToken);
    check('Instructor token is rejected on student routes (403)', r.status === 403);

  
    r = await api('DELETE', `/student/courses/${A.courseId}/enroll`, null, studentToken);
    check('Student unenrolls', r.status === 200);
    r = await api('GET', `/student/lessons/${l1}`, null, studentToken);
    check('After unenrolling, content is blocked again (403)', r.status === 403);
    await api('POST', `/student/courses/${A.courseId}/enroll`, null, studentToken);
    r = await api('GET', `/student/courses/${A.courseId}/learn`, null, studentToken);
    check('Re-enrolling starts again at 0%', r.data.progress.percent === 0);
    await api('DELETE', `/student/courses/${A.courseId}/enroll`, null, studentToken);

    const B = await buildCourse(instructorToken, `Free Order Course ${stamp}`, false, 2);
    courseIds.push(B.courseId);
    await api('DELETE', `/student/courses/${B.courseId}/enroll`, null, studentToken);
    await api('POST', `/student/courses/${B.courseId}/enroll`, null, studentToken);
    r = await api('GET', `/student/lessons/${B.lessonIds[1]}`, null, studentToken);
    check('Without sequential unlock, lesson 2 opens directly', r.status === 200);
    r = await api('POST', `/student/lessons/${B.lessonIds[1]}/complete`, null, studentToken);
    check('Completing lesson 2 first gives 50%', r.status === 200 && r.data.progress.percent === 50);
    await api('DELETE', `/student/courses/${B.courseId}/enroll`, null, studentToken);
  } catch (err) {
    failed++;
    console.log('\n❌ Test stopped:', err.message);
  } finally {
    for (const id of courseIds) {
      await api('DELETE', `/instructor/courses/${id}`, null, instructorToken);
    }
  }

  console.log(`\nResult: ${passed} passed, ${failed} failed\n`);
  process.exit(failed ? 1 : 0);
})();
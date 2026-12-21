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

(async () => {
  const createdCourseIds = [];
  let instructorToken = '';

  try {
    console.log('\n--- PHASE 3: Catalog and enrollment ---');

    const health = await api('GET', '/health');
    if (health.status !== 200) throw new Error('Server is not reachable on port 5000.');

    const inst = await api('POST', '/auth/login', { email: 'instructor@test.com', password: '123456' });
    const stu = await api('POST', '/auth/login', { email: 'student@test.com', password: '123456' });
    if (!inst.data.token || !stu.data.token) {
      throw new Error('Test users missing. Run: node tests/smoke.js first.');
    }
    instructorToken = inst.data.token;
    const studentToken = stu.data.token;

    
    const token = `p3${Date.now()}`;

    
    const a = await api('POST', '/instructor/courses', {
      title: `Catalog Test ${token}`,
      description: 'A course used by the automatic test.',
      category: 'TestCategory',
      level: 'beginner',
    }, instructorToken);
    check('Instructor created test course A', a.status === 201, JSON.stringify(a.data));
    const courseId = a.data.course._id;
    createdCourseIds.push(courseId);

    const b = await api('POST', '/instructor/courses', {
      title: `Draft Course ${token}`,
      description: 'This one stays a draft.',
      category: 'TestCategory',
      level: 'beginner',
    }, instructorToken);
    const draftId = b.data.course._id;
    createdCourseIds.push(draftId);

    const mod = await api('POST', `/instructor/courses/${courseId}/modules`, { title: 'Module One' }, instructorToken);
    const moduleId = mod.data.module._id;
    await api('POST', `/instructor/modules/${moduleId}/lessons`, {
      title: 'Lesson One', type: 'text', content: 'SECRET LESSON CONTENT',
    }, instructorToken);

    
    let cat = await api('GET', `/courses?search=${token}`);
    check('Draft courses are hidden from the catalog', cat.status === 200 && cat.data.pagination.total === 0);

    const pub = await api('PATCH', `/instructor/courses/${courseId}/publish`, null, instructorToken);
    check('Course A published (instructor must be approved)', pub.status === 200, JSON.stringify(pub.data));

    
    cat = await api('GET', `/courses?search=${token}`);
    check('Search finds the published course', cat.data.pagination.total === 1);
    check('Catalog card includes instructor and lesson count',
      cat.data.courses[0] && cat.data.courses[0].instructor.name && cat.data.courses[0].lessonCount === 1);

    cat = await api('GET', `/courses?search=${token}&level=advanced`);
    check('Level filter excludes non-matching courses', cat.data.pagination.total === 0);

    cat = await api('GET', `/courses?search=${token}&level=beginner&category=testcategory`);
    check('Category + level filters match (case-insensitive)', cat.data.pagination.total === 1);

    cat = await api('GET', '/courses?limit=1&page=1&sort=title');
    check('Pagination returns the requested page size',
      cat.status === 200 && cat.data.courses.length <= 1 && cat.data.pagination.limit === 1);

    const cats = await api('GET', '/courses/categories');
    check('Categories list includes TestCategory', cats.data.categories && cats.data.categories.includes('TestCategory'));

   
    let details = await api('GET', `/courses/${courseId}`);
    check('Guest can open course details', details.status === 200);
    check('Details include the syllabus', details.data.syllabus && details.data.syllabus[0].lessons.length === 1);
    check('Lesson content is NOT exposed in details', !JSON.stringify(details.data).includes('SECRET LESSON CONTENT'));
    check('Guest sees isEnrolled = false', details.data.isEnrolled === false);

    const draftDetails = await api('GET', `/courses/${draftId}`);
    check('Draft course details return 404', draftDetails.status === 404);

  
    const noLogin = await api('POST', `/student/courses/${courseId}/enroll`);
    check('Enroll without login gives 401', noLogin.status === 401);

    const instEnroll = await api('POST', `/student/courses/${courseId}/enroll`, null, instructorToken);
    check('Instructor cannot enroll (403)', instEnroll.status === 403);

    const draftEnroll = await api('POST', `/student/courses/${draftId}/enroll`, null, studentToken);
    check('Cannot enroll in a draft course (404)', draftEnroll.status === 404);

 
    await api('DELETE', `/student/courses/${courseId}/enroll`, null, studentToken);

    const enroll = await api('POST', `/student/courses/${courseId}/enroll`, null, studentToken);
    check('Student can enroll (201)', enroll.status === 201, JSON.stringify(enroll.data));

    const dup = await api('POST', `/student/courses/${courseId}/enroll`, null, studentToken);
    check('Duplicate enrollment is rejected (409)', dup.status === 409);

    details = await api('GET', `/courses/${courseId}`, null, studentToken);
    check('Details show isEnrolled = true for the student', details.data.isEnrolled === true);
    check('Student count is 1', details.data.studentCount === 1);

    let mine = await api('GET', '/student/my-courses', null, studentToken);
    const entry = mine.data.courses && mine.data.courses.find((c) => c.course._id === courseId);
    check('My Courses lists the enrolled course with progress', !!entry && entry.progress === 0 && entry.totalLessons === 1);

    const un = await api('DELETE', `/student/courses/${courseId}/enroll`, null, studentToken);
    check('Student can unenroll', un.status === 200);

    const un2 = await api('DELETE', `/student/courses/${courseId}/enroll`, null, studentToken);
    check('Unenrolling twice gives 404', un2.status === 404);

    mine = await api('GET', '/student/my-courses', null, studentToken);
    check('Course disappears from My Courses after unenrolling',
      !mine.data.courses.find((c) => c.course._id === courseId));
  } catch (err) {
    failed++;
    console.log('\n❌ Test stopped:', err.message);
  } finally {
    
    for (const id of createdCourseIds) {
      await api('DELETE', `/instructor/courses/${id}`, null, instructorToken);
    }
  }

  console.log(`\nResult: ${passed} passed, ${failed} failed\n`);
  process.exit(failed ? 1 : 0);
})();
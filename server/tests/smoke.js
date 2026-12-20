const BASE = 'http://localhost:5000/api';

const ADMIN = { email: 'admin@skillforge.com', password: 'Admin@12345' };
const STUDENT = { name: 'Ali Student', email: 'student@test.com', password: '123456' };
const INSTRUCTOR = { name: 'Sara Instructor', email: 'instructor@test.com', password: '123456', role: 'instructor' };
const INSTRUCTOR2 = { name: 'Omar Instructor', email: 'instructor2@test.com', password: '123456', role: 'instructor' };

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
    /* response had no JSON body */
  }
  return { status: res.status, data };
}

// Prints PASS/FAIL for one check
function check(name, condition, extra = '') {
  if (condition) {
    passed++;
    console.log(`  ✅ ${name}`);
  } else {
    failed++;
    console.log(`  ❌ ${name} ${extra}`);
  }
}


async function registerOrLogin(user) {
  const reg = await api('POST', '/auth/register', user);
  if (reg.status === 201) return { token: reg.data.token, user: reg.data.user, created: true };
  const login = await api('POST', '/auth/login', { email: user.email, password: user.password });
  return { token: login.data.token, user: login.data.user, created: false };
}

const lessonTitles = (syllabus) => syllabus[0].lessons.map((l) => l.title);

(async () => {
  try {
    console.log('\n--- PHASE 1: Authentication ---');

    const health = await api('GET', '/health');
    check('Health check responds', health.status === 200, `(status ${health.status}, is the server running?)`);
    if (health.status !== 200) throw new Error('Server is not reachable on port 5000.');

    const student = await registerOrLogin(STUDENT);
    check('Student can register / login', !!student.token);

    const instructor = await registerOrLogin(INSTRUCTOR);
    check('Instructor can register / login', !!instructor.token);

    const instructor2 = await registerOrLogin(INSTRUCTOR2);
    check('Second instructor can register / login', !!instructor2.token);
    check('Second instructor is NOT approved', instructor2.user.isApproved === false);

    const admin = await api('POST', '/auth/login', ADMIN);
    check('Admin can login (did you run npm run seed:admin?)', admin.status === 200, `(status ${admin.status})`);
    const adminToken = admin.data.token;

    const me = await api('GET', '/auth/me', null, student.token);
    check('GET /auth/me returns the student', me.data.user && me.data.user.email === STUDENT.email);

    const noToken = await api('GET', '/auth/me');
    check('No token gives 401', noToken.status === 401);

    const wrongPass = await api('POST', '/auth/login', { email: STUDENT.email, password: 'wrongpass' });
    check('Wrong password gives 401', wrongPass.status === 401);

       const hackerBody = { name: 'Hacker', email: 'hacker@test.com', password: '123456', role: 'admin' };
    await api('POST', '/auth/register', hackerBody);
    
    const hackerLogin = await api('POST', '/auth/login', { email: hackerBody.email, password: hackerBody.password });
    check(
      'Cannot self-register as admin',
      hackerLogin.data.user && hackerLogin.data.user.role !== 'admin'
    );

    const studentOnAdmin = await api('GET', '/admin/users', null, student.token);
    check('Student gets 403 on admin route', studentOnAdmin.status === 403);

    const pending = await api('GET', '/admin/users?role=instructor', null, adminToken);
    check('Admin can list instructors', pending.status === 200);
    const inst = pending.data.users.find((u) => u.email === INSTRUCTOR.email);
    const approve = await api('PATCH', `/admin/instructors/${inst._id}/approve`, null, adminToken);
    check('Admin can approve instructor', approve.status === 200);

    console.log('\n--- PHASE 2: Courses, modules, lessons ---');

    const studentOnInstructor = await api('GET', '/instructor/courses', null, student.token);
    check('Student gets 403 on instructor route', studentOnInstructor.status === 403);

    const course = await api('POST', '/instructor/courses', {
      title: 'Web Development Basics',
      description: 'Learn HTML, CSS and JavaScript from scratch.',
      category: 'Programming',
      level: 'beginner',
      thumbnail: 'https://picsum.photos/600/400',
    }, instructor.token);
    check('Instructor can create a course', course.status === 201, JSON.stringify(course.data));
    const courseId = course.data.course._id;
    check('New course starts as draft', course.data.course.status === 'draft');

    const mod = await api('POST', `/instructor/courses/${courseId}/modules`, { title: 'Getting Started' }, instructor.token);
    check('Instructor can add a module', mod.status === 201);
    const moduleId = mod.data.module._id;

    const l1 = await api('POST', `/instructor/modules/${moduleId}/lessons`, {
      title: 'What is HTML?', type: 'text', content: '# HTML\nHTML is the **structure** of a page.',
    }, instructor.token);
    const l2 = await api('POST', `/instructor/modules/${moduleId}/lessons`, {
      title: 'HTML Crash Course', type: 'video', videoUrl: 'https://www.youtube.com/watch?v=UB1O30fR-EE',
    }, instructor.token);
    const l3 = await api('POST', `/instructor/modules/${moduleId}/lessons`, {
      title: 'Cheat Sheet', type: 'file', fileUrl: 'https://example.com/cheatsheet.pdf',
    }, instructor.token);
    check('Text, video and file lessons created', l1.status === 201 && l2.status === 201 && l3.status === 201);

    const badVideo = await api('POST', `/instructor/modules/${moduleId}/lessons`, {
      title: 'Bad', type: 'video', videoUrl: 'https://evil.com/x',
    }, instructor.token);
    check('Invalid video URL is rejected (400)', badVideo.status === 400);

    let syllabus = await api('GET', `/instructor/courses/${courseId}`, null, instructor.token);
    check(
      'Syllabus lists lessons in order',
      JSON.stringify(lessonTitles(syllabus.data.syllabus)) ===
        JSON.stringify(['What is HTML?', 'HTML Crash Course', 'Cheat Sheet'])
    );

    const move = await api('PATCH', `/instructor/lessons/${l3.data.lesson._id}/move`, { direction: 'up' }, instructor.token);
    check('Lesson can be moved up', move.status === 200 && move.data.moved === true);
    syllabus = await api('GET', `/instructor/courses/${courseId}`, null, instructor.token);
    check(
      'New order is correct after moving',
      JSON.stringify(lessonTitles(syllabus.data.syllabus)) ===
        JSON.stringify(['What is HTML?', 'Cheat Sheet', 'HTML Crash Course'])
    );

    const update = await api('PUT', `/instructor/courses/${courseId}`, { title: 'Web Development Basics (Updated)' }, instructor.token);
    check('Instructor can edit the course', update.status === 200);

    const publish = await api('PATCH', `/instructor/courses/${courseId}/publish`, null, instructor.token);
    check('Approved instructor can publish', publish.status === 200 && publish.data.course.status === 'published');

    // Ownership + approval checks
    const otherGet = await api('GET', `/instructor/courses/${courseId}`, null, instructor2.token);
    check("Other instructor gets 403 on someone else's course", otherGet.status === 403);

    const otherDelete = await api('DELETE', `/instructor/courses/${courseId}`, null, instructor2.token);
    check("Other instructor cannot delete someone else's course", otherDelete.status === 403);

    const draft2 = await api('POST', '/instructor/courses', {
      title: 'Unapproved Course', description: 'Test', category: 'Test',
    }, instructor2.token);
    const publish2 = await api('PATCH', `/instructor/courses/${draft2.data.course._id}/publish`, null, instructor2.token);
    check('Unapproved instructor cannot publish (403)', publish2.status === 403);
    await api('DELETE', `/instructor/courses/${draft2.data.course._id}`, null, instructor2.token);

    const archive = await api('PATCH', `/instructor/courses/${courseId}/archive`, null, instructor.token);
    check('Instructor can archive a course', archive.status === 200 && archive.data.course.status === 'archived');

    const del = await api('DELETE', `/instructor/courses/${courseId}`, null, instructor.token);
    check('Instructor can delete the course (test cleanup)', del.status === 200);
    const gone = await api('GET', `/instructor/courses/${courseId}`, null, instructor.token);
    check('Deleted course returns 404', gone.status === 404);
  } catch (err) {
    failed++;
    console.log('\n❌ Test stopped:', err.message);
  }

  console.log(`\nResult: ${passed} passed, ${failed} failed\n`);
  process.exit(failed ? 1 : 0);
})();
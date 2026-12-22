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

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const QUESTIONS = [
  { text: '2 + 2 = ?', type: 'single', points: 1, options: [{ text: '3' }, { text: '4', isCorrect: true }, { text: '5' }] },
  {
    text: 'Which are programming languages?',
    type: 'multiple',
    points: 1,
    options: [{ text: 'Python', isCorrect: true }, { text: 'HTML' }, { text: 'JavaScript', isCorrect: true }, { text: 'Coffee' }],
  },
  { text: 'The sky is blue.', type: 'truefalse', points: 1, options: [{ text: 'True', isCorrect: true }, { text: 'False' }] },
];


const correctAnswers = (fullQuiz) =>
  fullQuiz.questions.map((q) => ({
    questionId: q._id,
    selected: q.options.filter((o) => o.isCorrect).map((o) => o._id),
  }));
const wrongAnswers = (fullQuiz) =>
  fullQuiz.questions.map((q) => ({
    questionId: q._id,
    selected: [q.options.find((o) => !o.isCorrect)._id],
  }));

(async () => {
  let instructorToken = '';
  let courseId = '';

  try {
    console.log('\n--- PHASE 5: Quiz engine ---');

    const health = await api('GET', '/health');
    if (health.status !== 200) throw new Error('Server is not reachable on port 5000.');

    const inst = await api('POST', '/auth/login', { email: 'instructor@test.com', password: '123456' });
    const inst2 = await api('POST', '/auth/login', { email: 'instructor2@test.com', password: '123456' });
    const stu = await api('POST', '/auth/login', { email: 'student@test.com', password: '123456' });
    if (!inst.data.token || !inst2.data.token || !stu.data.token) {
      throw new Error('Test users missing. Run: node tests/smoke.js first.');
    }
    instructorToken = inst.data.token;
    const studentToken = stu.data.token;

    
    await api('POST', '/auth/register', { name: 'Second Student', email: 'student2@test.com', password: '123456' });
    const stu2 = await api('POST', '/auth/login', { email: 'student2@test.com', password: '123456' });
    const student2Token = stu2.data.token;

    
    const c = await api('POST', '/instructor/courses', {
      title: `Quiz Test Course ${Date.now()}`, description: 'Phase 5 test', category: 'TestCategory', level: 'beginner',
    }, instructorToken);
    courseId = c.data.course._id;
    const m = await api('POST', `/instructor/courses/${courseId}/modules`, { title: 'Module' }, instructorToken);
    await api('POST', `/instructor/modules/${m.data.module._id}/lessons`, { title: 'L1', type: 'text', content: 'x' }, instructorToken);
    await api('PATCH', `/instructor/courses/${courseId}/publish`, null, instructorToken);

   
    let r = await api('POST', `/instructor/courses/${courseId}/quizzes`, {
      title: 'Bad', timeLimitMinutes: 5, passingScore: 60, maxAttempts: 2,
      questions: [{ text: 'Q', type: 'single', options: [{ text: 'a', isCorrect: true }, { text: 'b', isCorrect: true }] }],
    }, instructorToken);
    check('Single choice with 2 correct options is rejected (400)', r.status === 400);

    r = await api('POST', `/instructor/courses/${courseId}/quizzes`, {
      title: 'Nope', timeLimitMinutes: 5, questions: QUESTIONS,
    }, studentToken);
    check('A student cannot create quizzes (403)', r.status === 403);

    r = await api('POST', `/instructor/courses/${courseId}/quizzes`, {
      title: 'Nope', timeLimitMinutes: 5, questions: QUESTIONS,
    }, inst2.data.token);
    check("Another instructor cannot add a quiz to someone else's course (403)", r.status === 403);

    r = await api('POST', `/instructor/courses/${courseId}/quizzes`, {
      title: 'Main Quiz', timeLimitMinutes: 5, passingScore: 60, maxAttempts: 2, questions: QUESTIONS,
    }, instructorToken);
    check('Instructor creates a valid quiz (201)', r.status === 201, JSON.stringify(r.data));
    const quizId = r.data.quiz._id;

    r = await api('GET', `/instructor/quizzes/${quizId}`, null, instructorToken);
    const fullQuiz = r.data.quiz;
    check('Instructor can read the quiz with correct answers', fullQuiz.questions[0].options.some((o) => o.isCorrect));

    r = await api('GET', `/instructor/quizzes/${quizId}`, null, studentToken);
    check('A student cannot read the instructor quiz view (403)', r.status === 403);

    
    r = await api('POST', `/student/quizzes/${quizId}/start`, null, studentToken);
    check('Not enrolled: cannot start the quiz (403)', r.status === 403);

    await api('DELETE', `/student/courses/${courseId}/enroll`, null, studentToken);
    r = await api('POST', `/student/courses/${courseId}/enroll`, null, studentToken);
    check('Student enrolls', r.status === 201);

   
    r = await api('POST', `/student/quizzes/${quizId}/start`, null, studentToken);
    check('Student starts attempt 1 (201)', r.status === 201, JSON.stringify(r.data));
    const attempt1 = r.data.attempt._id;
    check('Start response has all 3 questions', r.data.questions.length === 3);
    check('Correct answers are NOT sent while the attempt runs', !JSON.stringify(r.data).includes('isCorrect'));
    check('Server sends expiry time and remaining seconds',
      !!r.data.attempt.expiresAt && r.data.attempt.remainingSeconds > 250 && r.data.attempt.remainingSeconds <= 300);

    const again = await api('POST', `/student/quizzes/${quizId}/start`, null, studentToken);
    check('Starting again resumes the same attempt', again.data.resumed === true && again.data.attempt._id === attempt1);

    let get = await api('GET', `/student/attempts/${attempt1}`, null, studentToken);
    check('Open attempt can be reloaded without correct answers',
      get.status === 200 && !JSON.stringify(get.data).includes('isCorrect'));

    get = await api('GET', `/student/attempts/${attempt1}`, null, student2Token);
    check("Another student cannot open someone else's attempt (404)", get.status === 404);

    r = await api('PUT', `/instructor/quizzes/${quizId}`, { title: 'Main Quiz (renamed)' }, instructorToken);
    check('Instructor can still change settings', r.status === 200);

    r = await api('POST', `/student/attempts/${attempt1}/submit`, { answers: correctAnswers(fullQuiz) }, student2Token);
    check("Another student cannot submit someone else's attempt (404)", r.status === 404);

    r = await api('POST', `/student/attempts/${attempt1}/submit`, { answers: correctAnswers(fullQuiz) }, studentToken);
    check('Submitting all correct answers gives 100% and passes',
      r.status === 200 && r.data.result.score === 100 && r.data.result.passed === true, JSON.stringify(r.data.result));
    check('Result includes the answer review with correct answers',
      r.data.review.length === 3 && r.data.review[0].options.some((o) => o.isCorrect));

    r = await api('POST', `/student/attempts/${attempt1}/submit`, { answers: correctAnswers(fullQuiz) }, studentToken);
    check('Submitting the same attempt twice is rejected (409)', r.status === 409);

    get = await api('GET', `/student/attempts/${attempt1}`, null, studentToken);
    check('Finished attempt shows the result page data', get.status === 200 && get.data.result.score === 100);

    r = await api('PUT', `/instructor/quizzes/${quizId}`, { questions: QUESTIONS }, instructorToken);
    check('Questions cannot be edited after students attempted (409)', r.status === 409);

    
    r = await api('POST', `/student/quizzes/${quizId}/start`, null, studentToken);
    check('Student starts attempt 2', r.status === 201 && r.data.resumed === false);
    const attempt2 = r.data.attempt._id;
    r = await api('POST', `/student/attempts/${attempt2}/submit`, { answers: wrongAnswers(fullQuiz) }, studentToken);
    check('All wrong answers give 0% and fail', r.status === 200 && r.data.result.score === 0 && r.data.result.passed === false);

    
    r = await api('POST', `/student/quizzes/${quizId}/start`, null, studentToken);
    check('A third attempt is blocked by maxAttempts (403)', r.status === 403);

    r = await api('GET', `/student/courses/${courseId}/quizzes`, null, studentToken);
    const entry = r.data.quizzes && r.data.quizzes.find((q) => q._id === quizId);
    check('Quiz list shows attempts used, best score and passed',
      !!entry && entry.attemptsUsed === 2 && entry.attemptsLeft === 0 && entry.bestScore === 100 && entry.passed === true);

    
    console.log('\n  (waiting about 10 seconds to test the server timer...)');
    r = await api('POST', `/instructor/courses/${courseId}/quizzes`, {
      title: 'Timer Quiz', timeLimitMinutes: 0.1, passingScore: 50, maxAttempts: 3,
      questions: [{ text: 'Timer?', type: 'truefalse', options: [{ text: 'True', isCorrect: true }, { text: 'False' }] }],
    }, instructorToken);
    const timerQuizId = r.data.quiz._id;
    const timerFull = (await api('GET', `/instructor/quizzes/${timerQuizId}`, null, instructorToken)).data.quiz;

    r = await api('POST', `/student/quizzes/${timerQuizId}/start`, null, studentToken);
    check('Timer quiz starts with about 6 seconds', r.status === 201 && r.data.attempt.remainingSeconds <= 6);
    const timerAttempt = r.data.attempt._id;

    await sleep(9500); 

    r = await api('POST', `/student/attempts/${timerAttempt}/submit`, { answers: correctAnswers(timerFull) }, studentToken);
    check('A late submission is rejected (403) even with correct answers', r.status === 403, JSON.stringify(r.data));

    get = await api('GET', `/student/attempts/${timerAttempt}`, null, studentToken);
    check('The late attempt is saved as expired with score 0',
      get.status === 200 && get.data.result.status === 'expired' && get.data.result.score === 0);

    r = await api('GET', `/student/courses/${courseId}/quizzes`, null, studentToken);
    const t = r.data.quizzes.find((q) => q._id === timerQuizId);
    check('The expired attempt still counts as used', !!t && t.attemptsUsed === 1 && t.attemptsLeft === 2);
  } catch (err) {
    failed++;
    console.log('\n❌ Test stopped:', err.message);
  } finally {
    if (courseId) {
      await api('DELETE', `/student/courses/${courseId}/enroll`, null, '');
      await api('DELETE', `/instructor/courses/${courseId}`, null, instructorToken);
    }
  }

  console.log(`\nResult: ${passed} passed, ${failed} failed\n`);
  process.exit(failed ? 1 : 0);
})();
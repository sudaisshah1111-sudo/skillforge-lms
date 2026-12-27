const Certificate = require('../src/models/Certificate');
const h = require('./testHelpers');

jest.setTimeout(60000);

const ID_FORMAT = /^SF(-[A-HJ-NP-Z2-9]{4}){4}$/;

describe('Certificates and public verification (integration)', () => {
  let instructor;
  let admin;
  let alice;
  let bob;
  let carol;
  let course1;
  let course2;
  let quizId;
  let fullQuiz;
  let aliceCertId;
  let carolCertId;

  const complete = (who, lessonId) => h.call('post', `/api/student/lessons/${lessonId}/complete`, who.token);
  const enroll = (who, courseId) => h.call('post', `/api/student/courses/${courseId}/enroll`, who.token);
  const myCertificates = async (who) => (await h.call('get', '/api/student/certificates', who.token)).body.certificates;
  const verify = (id) => h.call('get', `/api/verify/${encodeURIComponent(id)}`);

  beforeAll(async () => {
    await h.connectTestDb();
    instructor = await h.registerUser('instructor', 'Ina Instructor');
    admin = await h.makeAdmin();
    alice = await h.registerUser('student', 'Alice Student');
    bob = await h.registerUser('student', 'Bob Student');
    carol = await h.registerUser('student', 'Carol Student');

    course1 = await h.buildPublishedCourse(instructor.token, { title: 'Certificate Course', lessons: 1 });
    course2 = await h.buildPublishedCourse(instructor.token, { title: 'Course With Quiz', lessons: 1 });

    const quiz = await h.call('post', `/api/instructor/courses/${course2.courseId}/quizzes`, instructor.token, {
      title: 'Final Quiz',
      timeLimitMinutes: 5,
      passingScore: 60,
      maxAttempts: 3,
      questions: [
        {
          text: 'The sky is blue.',
          type: 'truefalse',
          options: [{ text: 'True', isCorrect: true }, { text: 'False', isCorrect: false }],
        },
      ],
    });
    quizId = quiz.body.quiz._id;
    fullQuiz = (await h.call('get', `/api/instructor/quizzes/${quizId}`, instructor.token)).body.quiz;
  });

  afterAll(async () => {
    await h.disconnectTestDb();
  });

  test('finishing the last lesson issues the certificate automatically', async () => {
    expect((await enroll(alice, course1.courseId)).status).toBe(201);
    const done = await complete(alice, course1.lessonIds[0]);
    expect(done.status).toBe(200);
    expect(done.body.certificateIssued).toBe(true);
    const list = await myCertificates(alice);
    expect(list).toHaveLength(1);
    aliceCertId = list[0].certificateId;
  });

  test('the certificate ID is random and well formed', () => {
    expect(aliceCertId).toMatch(ID_FORMAT);
  });

  test('anyone can verify it without logging in (valid)', async () => {
    const res = await verify(aliceCertId);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('valid');
    expect(res.body.certificate).toMatchObject({
      certificateId: aliceCertId,
      studentName: 'Alice Student',
      courseTitle: 'Certificate Course',
      instructorName: 'Ina Instructor',
    });
  });

  test('verification accepts lower case IDs', async () => {
    const res = await verify(aliceCertId.toLowerCase());
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('valid');
  });

  test('verification never exposes emails or internal ids', async () => {
    const res = await verify(aliceCertId);
    expect(JSON.stringify(res.body)).not.toContain('@');
    expect(res.body.certificate).not.toHaveProperty('_id');
    expect(res.body.certificate).not.toHaveProperty('student');
  });

  test('an unknown but well-formed ID is invalid (404)', async () => {
    const res = await verify('SF-AAAA-BBBB-CCCC-DDDD');
    expect(res.status).toBe(404);
    expect(res.body.status).toBe('invalid');
  });

  test('a badly formatted ID is invalid (404)', async () => {
    const res = await verify('12345');
    expect(res.status).toBe(404);
    expect(res.body.status).toBe('invalid');
  });

  test('injection-style input is treated as an invalid ID (404)', async () => {
    for (const evil of ["SF-AAAA-BBBB-CCCC-DDDD' OR '1'='1", '{"$ne":null}', '../../etc/passwd']) {
      const res = await verify(evil);
      expect(res.status).toBe(404);
      expect(res.body.status).toBe('invalid');
    }
  });

  test('the owner downloads a real PDF certificate', async () => {
    const res = await h
      .call('get', `/api/student/certificates/${aliceCertId}/pdf`, alice.token)
      .buffer(true)
      .parse(h.binaryParser);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('application/pdf');
    expect(res.body.slice(0, 4).toString()).toBe('%PDF');
    expect(res.body.length).toBeGreaterThan(2000);
  });

  test("another student cannot download it (404) and a guest gets 401", async () => {
    const other = await h.call('get', `/api/student/certificates/${aliceCertId}/pdf`, bob.token);
    expect(other.status).toBe(404);
    const guest = await h.call('get', `/api/student/certificates/${aliceCertId}/pdf`);
    expect(guest.status).toBe(401);
  });

  test('a second student receives a different ID', async () => {
    await enroll(bob, course1.courseId);
    const done = await complete(bob, course1.lessonIds[0]);
    expect(done.body.certificateIssued).toBe(true);
    const bobCertId = (await myCertificates(bob))[0].certificateId;
    expect(bobCertId).toMatch(ID_FORMAT);
    expect(bobCertId).not.toBe(aliceCertId);
    expect(await Certificate.countDocuments({ course: course1.courseId })).toBe(2);
  });

  test('a certificate keeps the name it was issued with, even after a rename', async () => {
    const rename = await h.call('put', '/api/auth/profile', alice.token, { name: 'Alice Renamed' });
    expect(rename.status).toBe(200);
    const res = await verify(aliceCertId);
    expect(res.body.certificate.studentName).toBe('Alice Student');
  });

  test('a student with an unpassed quiz cannot get a certificate', async () => {
    await enroll(carol, course2.courseId);
    const done = await complete(carol, course2.lessonIds[0]);
    expect(done.body.progress.percent).toBe(100);
    expect(done.body.certificateIssued).toBe(false);

    const claim = await h.call('post', `/api/student/courses/${course2.courseId}/certificate`, carol.token);
    expect(claim.status).toBe(403);
    const eligibility = await h.call('get', `/api/student/courses/${course2.courseId}/certificate/eligibility`, carol.token);
    expect(eligibility.body.eligible).toBe(false);
    expect(eligibility.body.details.quizzes.done).toBe(false);
  });

  test('passing the last quiz issues the certificate automatically', async () => {
    const start = await h.call('post', `/api/student/quizzes/${quizId}/start`, carol.token);
    expect(start.status).toBe(201);
    const answers = fullQuiz.questions.map((q) => ({
      questionId: q._id,
      selected: q.options.filter((o) => o.isCorrect).map((o) => o._id),
    }));
    const submit = await h.call('post', `/api/student/attempts/${start.body.attempt._id}/submit`, carol.token, { answers });
    expect(submit.status).toBe(200);
    expect(submit.body.result.passed).toBe(true);

    const eligibility = await h.call('get', `/api/student/courses/${course2.courseId}/certificate/eligibility`, carol.token);
    expect(eligibility.body.certificate).not.toBeNull();
    carolCertId = eligibility.body.certificate.certificateId;
    expect((await verify(carolCertId)).body.status).toBe('valid');
  });

  test('only an admin can revoke (student 403, instructor 403, guest 401, unknown ID 404)', async () => {
    const url = `/api/admin/certificates/${aliceCertId}/revoke`;
    expect((await h.call('patch', url, alice.token, { reason: 'x' })).status).toBe(403);
    expect((await h.call('patch', url, instructor.token, { reason: 'x' })).status).toBe(403);
    expect((await h.call('patch', url, null, { reason: 'x' })).status).toBe(401);
    const unknown = await h.call('patch', '/api/admin/certificates/SF-AAAA-BBBB-CCCC-DDDD/revoke', admin.token, { reason: 'x' });
    expect(unknown.status).toBe(404);
  });

  test('an admin revokes a certificate, and revoking twice gives 409', async () => {
    const url = `/api/admin/certificates/${aliceCertId}/revoke`;
    const first = await h.call('patch', url, admin.token, { reason: 'Issued by mistake' });
    expect(first.status).toBe(200);
    expect(first.body.certificate.status).toBe('revoked');
    const second = await h.call('patch', url, admin.token, { reason: 'Again' });
    expect(second.status).toBe(409);
  });

  test('verification now says "revoked" and keeps the reason private', async () => {
    const res = await verify(aliceCertId);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('revoked');
    expect(JSON.stringify(res.body)).not.toContain('Issued by mistake');
    // other certificates stay valid
    expect((await verify(carolCertId)).body.status).toBe('valid');
  });

  test('a revoked certificate can be neither downloaded nor claimed again (403)', async () => {
    const download = await h.call('get', `/api/student/certificates/${aliceCertId}/pdf`, alice.token);
    expect(download.status).toBe(403);
    const claim = await h.call('post', `/api/student/courses/${course1.courseId}/certificate`, alice.token);
    expect(claim.status).toBe(403);
  });

  test('the admin list can filter revoked certificates', async () => {
    const res = await h.call('get', '/api/admin/certificates?status=revoked', admin.token);
    expect(res.status).toBe(200);
    expect(res.body.certificates.map((c) => c.certificateId)).toContain(aliceCertId);
    expect(res.body.certificates.every((c) => c.status === 'revoked')).toBe(true);
  });

  test('a course with issued certificates cannot be deleted (409)', async () => {
    const res = await h.call('delete', `/api/instructor/courses/${course1.courseId}`, instructor.token);
    expect(res.status).toBe(409);
  });
});
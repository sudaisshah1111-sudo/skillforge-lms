const mongoose = require('mongoose');
const Enrollment = require('../src/models/Enrollment');
const LessonProgress = require('../src/models/LessonProgress');
const Notification = require('../src/models/Notification');
const EmailJob = require('../src/models/EmailJob');
const h = require('./testHelpers');

jest.setTimeout(60000);

describe('Enrollment (integration)', () => {
  let instructor;
  let student;
  let student2;
  let student3;
  let courseId;
  let lessonIds;
  let draftId;

  const enroll = (who, id = courseId) => h.call('post', `/api/student/courses/${id}/enroll`, who.token);

  beforeAll(async () => {
    await h.connectTestDb();
    instructor = await h.registerUser('instructor', 'Ina Instructor');
    student = await h.registerUser('student', 'Sam Student');
    student2 = await h.registerUser('student', 'Sue Student');
    student3 = await h.registerUser('student', 'Tom Student');
    ({ courseId, lessonIds } = await h.buildPublishedCourse(instructor.token, { title: 'Enrollment Course', lessons: 2 }));
    const draft = await h.call('post', '/api/instructor/courses', instructor.token, {
      title: 'Hidden Draft',
      description: 'Not published',
      category: 'Testing',
    });
    draftId = draft.body.course._id;
  });

  afterAll(async () => {
    await h.disconnectTestDb();
  });

  test('enrolling without login is rejected (401)', async () => {
    const res = await h.call('post', `/api/student/courses/${courseId}/enroll`);
    expect(res.status).toBe(401);
  });

  test('an instructor token cannot enroll (403)', async () => {
    const res = await enroll(instructor);
    expect(res.status).toBe(403);
  });

  test('a draft course cannot be joined (404)', async () => {
    const res = await enroll(student3, draftId);
    expect(res.status).toBe(404);
  });

  test('a course that does not exist cannot be joined (404)', async () => {
    const res = await enroll(student3, new mongoose.Types.ObjectId().toString());
    expect(res.status).toBe(404);
  });

  test('a malformed course id is rejected (400)', async () => {
    const res = await enroll(student3, 'not-an-id');
    expect(res.status).toBe(400);
  });

  test('a student can enroll in a published course (201)', async () => {
    const res = await enroll(student);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(await Enrollment.countDocuments({ student: student.user.id, course: courseId })).toBe(1);
  });

  test('enrolling creates bell notifications and queues an email', async () => {
    expect(await Notification.countDocuments({ user: student.user.id, type: 'enrollment' })).toBe(1);
    expect(await Notification.countDocuments({ user: instructor.user.id, type: 'new_student' })).toBe(1);
    expect(await EmailJob.countDocuments({ to: student.email })).toBe(1);
  });

  test('a duplicate enrollment is rejected (409) and no second row is created', async () => {
    const res = await enroll(student);
    expect(res.status).toBe(409);
    expect(await Enrollment.countDocuments({ student: student.user.id, course: courseId })).toBe(1);
  });

  test('two simultaneous clicks create only one enrollment (unique index)', async () => {
    const results = await Promise.all([enroll(student2), enroll(student2)]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await Enrollment.countDocuments({ student: student2.user.id, course: courseId })).toBe(1);
  });

  test('course details show isEnrolled correctly and count 2 students', async () => {
    const asStudent = await h.call('get', `/api/courses/${courseId}`, student.token);
    const asOther = await h.call('get', `/api/courses/${courseId}`, student3.token);
    const asGuest = await h.call('get', `/api/courses/${courseId}`);
    expect(asStudent.body.isEnrolled).toBe(true);
    expect(asOther.body.isEnrolled).toBe(false);
    expect(asGuest.body.isEnrolled).toBe(false);
    expect(asStudent.body.studentCount).toBe(2);
  });

  test('"My courses" lists the course with 0% progress', async () => {
    const res = await h.call('get', '/api/student/my-courses', student.token);
    expect(res.status).toBe(200);
    expect(res.body.courses).toHaveLength(1);
    expect(res.body.courses[0]).toMatchObject({ progress: 0, totalLessons: 2, completedLessons: 0 });
  });

  test('the catalog card shows the student count', async () => {
    const res = await h.call('get', '/api/courses?search=Enrollment');
    expect(res.status).toBe(200);
    expect(res.body.courses[0].studentCount).toBe(2);
  });

  test('a student who is not enrolled cannot open lesson content (403)', async () => {
    const res = await h.call('get', `/api/student/lessons/${lessonIds[0]}`, student3.token);
    expect(res.status).toBe(403);
  });

  test('an enrolled student completes a lesson and reaches 50%', async () => {
    const open = await h.call('get', `/api/student/lessons/${lessonIds[0]}`, student.token);
    expect(open.status).toBe(200);
    const done = await h.call('post', `/api/student/lessons/${lessonIds[0]}/complete`, student.token);
    expect(done.status).toBe(200);
    expect(done.body.progress.percent).toBe(50);
    const mine = await h.call('get', '/api/student/my-courses', student.token);
    expect(mine.body.courses[0].progress).toBe(50);
  });

  test('unenrolling removes access and clears progress', async () => {
    const res = await h.call('delete', `/api/student/courses/${courseId}/enroll`, student.token);
    expect(res.status).toBe(200);
    const lesson = await h.call('get', `/api/student/lessons/${lessonIds[0]}`, student.token);
    expect(lesson.status).toBe(403);
    expect(await LessonProgress.countDocuments({ student: student.user.id })).toBe(0);
    expect(await Enrollment.countDocuments({ student: student.user.id })).toBe(0);
  });

  test('unenrolling twice gives 404', async () => {
    const res = await h.call('delete', `/api/student/courses/${courseId}/enroll`, student.token);
    expect(res.status).toBe(404);
  });

  test('enrolling again starts from 0%', async () => {
    const again = await enroll(student);
    expect(again.status).toBe(201);
    const learn = await h.call('get', `/api/student/courses/${courseId}/learn`, student.token);
    expect(learn.status).toBe(200);
    expect(learn.body.progress.percent).toBe(0);
  });
});
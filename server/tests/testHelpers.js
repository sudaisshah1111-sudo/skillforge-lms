require('dotenv').config();
const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');

// Integration tests use their own database, never the real one
const TEST_DB = 'lms_test';
const PASSWORD = 'Passw0rd!';
let counter = 0;

const call = (method, url, token, body) => {
  let req = request(app)[method](url);
  if (token) req = req.set('Authorization', `Bearer ${token}`);
  return body ? req.send(body) : req;
};

// Removes every document of the test database (only if we are connected to lms_test)
const clearTestDb = async () => {
  if (mongoose.connection.name !== TEST_DB) {
    throw new Error(`Refusing to clear database "${mongoose.connection.name}"`);
  }
  await Promise.all(Object.values(mongoose.connection.collections).map((c) => c.deleteMany({})));
};

const connectTestDb = async () => {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is missing in .env');
  await mongoose.connect(process.env.MONGO_URI, { dbName: TEST_DB });
  // Build the unique indexes first, so duplicate checks behave like in production
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  await clearTestDb();
};

const disconnectTestDb = async () => {
  await clearTestDb();
  await mongoose.disconnect();
};

// Registers a user through the real API. Instructors are approved directly in the database.
const registerUser = async (role = 'student', name) => {
  const email = `${role}-${Date.now()}-${++counter}@example.com`;
  const res = await call('post', '/api/auth/register', null, {
    name: name || `Test ${role}`,
    email,
    password: PASSWORD,
    role,
  });
  if (res.status !== 201) throw new Error(`Register failed: ${res.status} ${JSON.stringify(res.body)}`);
  if (role === 'instructor') await User.updateOne({ _id: res.body.user.id }, { isApproved: true });
  return { token: res.body.token, user: res.body.user, email };
};

// Admins cannot register through the API, so this one is created directly
const makeAdmin = async () => {
  const email = `admin-${Date.now()}-${++counter}@example.com`;
  await User.create({ name: 'Test Admin', email, password: PASSWORD, role: 'admin', isApproved: true });
  const res = await call('post', '/api/auth/login', null, { email, password: PASSWORD });
  return { token: res.body.token, user: res.body.user, email };
};

// Course with one module and N text lessons, already published
const buildPublishedCourse = async (instructorToken, { title = 'Integration Course', lessons = 1, sequentialUnlock = false } = {}) => {
  const course = await call('post', '/api/instructor/courses', instructorToken, {
    title,
    description: 'Created by an integration test',
    category: 'Testing',
    level: 'beginner',
    sequentialUnlock,
  });
  if (course.status !== 201) throw new Error(`Course failed: ${course.status} ${JSON.stringify(course.body)}`);
  const courseId = course.body.course._id;

  const mod = await call('post', `/api/instructor/courses/${courseId}/modules`, instructorToken, { title: 'Module 1' });
  const lessonIds = [];
  for (let i = 1; i <= lessons; i++) {
    const lesson = await call('post', `/api/instructor/modules/${mod.body.module._id}/lessons`, instructorToken, {
      title: `Lesson ${i}`,
      type: 'text',
      content: `Content ${i}`,
    });
    lessonIds.push(lesson.body.lesson._id);
  }

  const published = await call('patch', `/api/instructor/courses/${courseId}/publish`, instructorToken);
  if (published.status !== 200) throw new Error(`Publish failed: ${published.status} ${JSON.stringify(published.body)}`);
  return { courseId, lessonIds };
};

// Lets supertest hand back a binary download (PDF) as a Buffer
const binaryParser = (res, callback) => {
  res.setEncoding('binary');
  let data = '';
  res.on('data', (chunk) => {
    data += chunk;
  });
  res.on('end', () => callback(null, Buffer.from(data, 'binary')));
};

module.exports = {
  TEST_DB,
  call,
  connectTestDb,
  disconnectTestDb,
  clearTestDb,
  registerUser,
  makeAdmin,
  buildPublishedCourse,
  binaryParser,
};
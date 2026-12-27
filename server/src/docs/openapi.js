// The whole API described in OpenAPI 3 format. Swagger UI (/api/docs) and docs/API.md are built from this file.
const PORT = process.env.PORT || 5000;

const ACCESS = {
  public: 'Public (no login)',
  any: 'Any logged-in user',
  student: 'Student',
  instructor: 'Instructor (owner of the course)',
  admin: 'Admin',
};

const paths = {};

// add(method, path, tag, summary, options)
// options: access, status (success code), body (JSON example), upload (file field), query [names], errors {code: text}, note
const add = (method, path, tag, summary, opts = {}) => {
  const access = opts.access || 'public';

  const parameters = [...path.matchAll(/\{(\w+)\}/g)].map((m) => ({
    name: m[1],
    in: 'path',
    required: true,
    schema: { type: 'string' },
  }));
  (opts.query || []).forEach((name) =>
    parameters.push({ name, in: 'query', required: false, schema: { type: 'string' } })
  );

  const responses = { [opts.status || 200]: { description: 'Success' } };
  if (opts.body || opts.upload) responses[400] = { description: 'Validation error' };
  if (access !== 'public') responses[401] = { description: 'Not logged in or invalid token' };
  if (['student', 'instructor', 'admin'].includes(access)) responses[403] = { description: 'Wrong role or not allowed' };
  Object.entries(opts.errors || {}).forEach(([code, description]) => {
    responses[code] = { description };
  });
  

  const operation = {
    tags: [tag],
    summary,
    description: [`**Access:** ${ACCESS[access]}.`, opts.note].filter(Boolean).join(' '),
    'x-access': ACCESS[access],
    parameters,
    responses,
  };
  if (access !== 'public') operation.security = [{ bearerAuth: [] }];
  if (opts.body) {
    operation.requestBody = {
      required: true,
      content: { 'application/json': { schema: { type: 'object' }, example: opts.body } },
    };
  }
  if (opts.upload) {
    operation.requestBody = {
      required: true,
      content: {
        'multipart/form-data': {
          schema: { type: 'object', required: ['file'], properties: { file: { type: 'string', format: 'binary' } } },
        },
      },
    };
  }

  paths[path] = paths[path] || {};
  paths[path][method] = operation;
};

/* ------------------------------ Auth ------------------------------ */
add('post', '/api/auth/register', 'Auth', 'Register a student or instructor', {
  status: 201,
  body: { name: 'Ali Ahmed', email: 'ali@example.com', password: 'Passw0rd!', role: 'student' },
  note: 'role can be "student" (default) or "instructor". Instructors must be approved by an admin before publishing. Admins cannot be created here.',
  errors: { 409: 'Email already registered' },
});
add('post', '/api/auth/login', 'Auth', 'Log in and receive a JWT', {
  body: { email: 'student@skillforge.com', password: 'Student@123' },
  errors: { 401: 'Wrong email or password', 403: 'Account suspended' },
});
add('post', '/api/auth/forgot-password', 'Auth', 'Email a password reset link', {
  body: { email: 'student@skillforge.com' },
  note: 'Always answers the same way, so nobody can find out which emails are registered. The link works for 30 minutes and once.',
});
add('post', '/api/auth/reset-password/{token}', 'Auth', 'Set a new password with the emailed token', {
  body: { password: 'NewPassw0rd!' },
  errors: { 400: 'Token invalid or expired, or password shorter than 6 characters' },
});
add('get', '/api/auth/me', 'Auth', 'Get the logged-in user', { access: 'any' });
add('put', '/api/auth/profile', 'Auth', 'Update name and avatar', {
  access: 'any',
  body: { name: 'Ali Ahmed', avatar: 'https://example.com/me.png' },
});

/* ------------------------- Public catalog ------------------------- */
add('get', '/api/health', 'Public catalog', 'Check that the API is running');
add('get', '/api/courses', 'Public catalog', 'Course catalog (published courses only)', {
  query: ['search', 'category', 'level', 'sort', 'page', 'limit'],
  note: 'level: beginner | intermediate | advanced. sort: newest | oldest | title. limit: 1-50 (default 9).',
});
add('get', '/api/courses/categories', 'Public catalog', 'List the categories used by published courses');
add('get', '/api/courses/{id}', 'Public catalog', 'Course details with syllabus and instructor', {
  note: 'Lesson content stays hidden until enrollment. If a student token is sent, the answer includes isEnrolled.',
  errors: { 404: 'Course not found or not published' },
});
add('get', '/api/verify/{certificateId}', 'Verification', 'Verify a certificate (public page)', {
  note: 'Returns status "valid" (200), "revoked" (200) or "invalid" (404). Rate limited to 60 requests per minute.',
  errors: { 404: 'No certificate with this ID (status: invalid)' },
});

/* ------------------------------ Student ---------------------------- */
add('get', '/api/student/my-courses', 'Student', 'My courses with progress percentage', { access: 'student' });
add('post', '/api/student/courses/{id}/enroll', 'Student', 'Enroll in a published course', {
  access: 'student',
  status: 201,
  errors: { 404: 'Course not found or not published', 409: 'Already enrolled' },
});
add('delete', '/api/student/courses/{id}/enroll', 'Student', 'Unenroll (also clears progress)', {
  access: 'student',
  errors: { 404: 'Not enrolled' },
});
add('get', '/api/student/courses/{id}/learn', 'Student', 'Lesson player data: syllabus with completed/locked flags, progress, resume lesson', {
  access: 'student',
  errors: { 403: 'Not enrolled' },
});
add('get', '/api/student/lessons/{id}', 'Student', 'Open a lesson (content, previous and next lesson)', {
  access: 'student',
  note: 'Remembers the lesson as the resume point.',
  errors: { 403: 'Not enrolled, or lesson locked by sequential unlock' },
});
add('post', '/api/student/lessons/{id}/complete', 'Student', 'Mark a lesson as completed', {
  access: 'student',
  note: 'Safe to call twice. May issue the certificate automatically (certificateIssued: true).',
});
add('get', '/api/student/courses/{id}/quizzes', 'Student', 'Quizzes of a course with attempts used and best score', { access: 'student' });
add('post', '/api/student/quizzes/{id}/start', 'Student', 'Start a quiz attempt', {
  access: 'student',
  status: 201,
  note: 'Questions and options are shuffled per attempt. The server stores the start and expiry time. Correct answers are never sent. An open attempt is resumed instead of creating a second one.',
  errors: { 403: 'Not enrolled, or all attempts used' },
});
add('get', '/api/student/attempts/{id}', 'Student', 'Reload a running attempt, or see the result and answer review of a finished one', {
  access: 'student',
  errors: { 404: 'Attempt not found (or it belongs to someone else)' },
});
add('post', '/api/student/attempts/{id}/submit', 'Student', 'Submit quiz answers', {
  access: 'student',
  body: { answers: [{ questionId: '<question id>', selected: ['<option id>'] }] },
  note: 'Rejected after the time limit (plus 2 seconds of network grace): the attempt is saved as expired with score 0.',
  errors: { 403: 'Time is up', 409: 'Attempt already finished' },
});
add('get', '/api/student/courses/{id}/assignments', 'Student', 'Assignments of a course with my submission and grade', { access: 'student' });
add('post', '/api/student/assignments/{id}/submit', 'Student', 'Upload an assignment file', {
  access: 'student',
  upload: true,
  status: 201,
  note: 'Form field "file": PDF, ZIP or image (PNG, JPG, GIF, WEBP), maximum 5 MB. The type is checked from the file content. Uploading again replaces the file until it is graded.',
  errors: { 403: 'Not enrolled or deadline passed', 409: 'Already graded', 413: 'File larger than 5 MB' },
});
add('get', '/api/student/assignments/{id}/submission', 'Student', 'My submission with marks and feedback', {
  access: 'student',
  errors: { 404: 'Nothing submitted yet' },
});
add('get', '/api/student/submissions/{id}/file', 'Student', 'Download my own submitted file', {
  access: 'student',
  note: 'Someone else\'s submission looks like it does not exist.',
  errors: { 404: 'Submission not found' },
});
add('get', '/api/student/courses/{id}/certificate/eligibility', 'Student', 'Which certificate requirements are met', { access: 'student' });
add('post', '/api/student/courses/{id}/certificate', 'Student', 'Claim the certificate once all requirements are met', {
  access: 'student',
  status: 201,
  note: 'Returns 200 with the existing certificate if you already have one.',
  errors: { 403: 'Requirements not met, or the certificate was revoked' },
});
add('get', '/api/student/certificates', 'Student', 'My certificates', { access: 'student' });
add('get', '/api/student/certificates/{certificateId}/pdf', 'Student', 'Download my certificate as a PDF', {
  access: 'student',
  errors: { 403: 'Certificate revoked', 404: 'Certificate not found' },
});

/* ---------------------------- Instructor --------------------------- */
add('post', '/api/instructor/courses', 'Instructor', 'Create a course (starts as draft)', {
  access: 'instructor',
  status: 201,
  body: {
    title: 'Web Development Basics',
    description: 'Learn HTML, CSS and JavaScript.',
    category: 'Programming',
    level: 'beginner',
    thumbnail: 'https://picsum.photos/600/400',
    sequentialUnlock: false,
  },
});
add('get', '/api/instructor/courses', 'Instructor', 'My courses', { access: 'instructor', query: ['status'] });
add('get', '/api/instructor/courses/{id}', 'Instructor', 'One of my courses with modules and lessons', { access: 'instructor' });
add('put', '/api/instructor/courses/{id}', 'Instructor', 'Edit a course', {
  access: 'instructor',
  body: { title: 'New title', description: 'New description', category: 'Programming', level: 'intermediate', sequentialUnlock: true },
});
add('delete', '/api/instructor/courses/{id}', 'Instructor', 'Delete a course with its modules, lessons, quizzes and files', {
  access: 'instructor',
  errors: { 409: 'The course has issued certificates: archive it instead' },
});
add('patch', '/api/instructor/courses/{id}/publish', 'Instructor', 'Publish a course', {
  access: 'instructor',
  errors: { 400: 'The course has no lessons', 403: 'Instructor account not approved yet' },
});
add('patch', '/api/instructor/courses/{id}/unpublish', 'Instructor', 'Move a course back to draft', { access: 'instructor' });
add('patch', '/api/instructor/courses/{id}/archive', 'Instructor', 'Archive a course', { access: 'instructor' });
add('post', '/api/instructor/courses/{courseId}/modules', 'Instructor', 'Add a module', {
  access: 'instructor',
  status: 201,
  body: { title: 'Getting Started' },
});
add('put', '/api/instructor/modules/{id}', 'Instructor', 'Rename a module', { access: 'instructor', body: { title: 'New title' } });
add('delete', '/api/instructor/modules/{id}', 'Instructor', 'Delete a module with its lessons', { access: 'instructor' });
add('patch', '/api/instructor/modules/{id}/move', 'Instructor', 'Move a module up or down', { access: 'instructor', body: { direction: 'up' } });
add('post', '/api/instructor/modules/{moduleId}/lessons', 'Instructor', 'Add a lesson', {
  access: 'instructor',
  status: 201,
  body: { title: 'What is HTML?', type: 'text', content: '# HTML\nHTML is the **structure** of a page.' },
  note: 'type "text" needs content (Markdown). type "video" needs videoUrl (YouTube or Google Drive). type "file" needs fileUrl.',
});
add('put', '/api/instructor/lessons/{id}', 'Instructor', 'Edit a lesson', { access: 'instructor', body: { title: 'New title', content: 'New text' } });
add('delete', '/api/instructor/lessons/{id}', 'Instructor', 'Delete a lesson', { access: 'instructor' });
add('patch', '/api/instructor/lessons/{id}/move', 'Instructor', 'Move a lesson up or down', { access: 'instructor', body: { direction: 'down' } });
add('post', '/api/instructor/courses/{courseId}/quizzes', 'Instructor', 'Create a quiz', {
  access: 'instructor',
  status: 201,
  body: {
    title: 'Final Quiz',
    timeLimitMinutes: 10,
    passingScore: 60,
    maxAttempts: 3,
    questions: [
      {
        text: 'The sky is blue.',
        type: 'truefalse',
        points: 1,
        options: [{ text: 'True', isCorrect: true }, { text: 'False', isCorrect: false }],
      },
    ],
  },
  note: 'type: single (exactly 1 correct option), multiple (1 or more), truefalse (exactly 2 options, 1 correct).',
});
add('get', '/api/instructor/courses/{courseId}/quizzes', 'Instructor', 'Quizzes of my course', { access: 'instructor' });
add('get', '/api/instructor/quizzes/{id}', 'Instructor', 'Full quiz including the correct answers', { access: 'instructor' });
add('put', '/api/instructor/quizzes/{id}', 'Instructor', 'Edit a quiz', {
  access: 'instructor',
  body: { title: 'Final Quiz', timeLimitMinutes: 15, passingScore: 70, maxAttempts: 2 },
  errors: { 409: 'Questions cannot be changed after students attempted the quiz' },
});
add('delete', '/api/instructor/quizzes/{id}', 'Instructor', 'Delete a quiz with its attempts', { access: 'instructor' });
add('post', '/api/instructor/courses/{courseId}/assignments', 'Instructor', 'Create an assignment', {
  access: 'instructor',
  status: 201,
  body: { title: 'Essay', description: 'Write a short essay.', dueDate: '2027-01-31T23:59:00.000Z', passingMarks: 50 },
});
add('get', '/api/instructor/courses/{courseId}/assignments', 'Instructor', 'Assignments with submission counts', { access: 'instructor' });
add('put', '/api/instructor/assignments/{id}', 'Instructor', 'Edit an assignment', { access: 'instructor', body: { title: 'Essay', passingMarks: 60 } });
add('delete', '/api/instructor/assignments/{id}', 'Instructor', 'Delete an assignment with its submissions and files', { access: 'instructor' });
add('get', '/api/instructor/assignments/{id}/submissions', 'Instructor', 'List submissions of an assignment', { access: 'instructor' });
add('patch', '/api/instructor/submissions/{id}/grade', 'Instructor', 'Grade a submission', {
  access: 'instructor',
  body: { marks: 85, feedback: 'Well done!' },
  note: 'marks must be 0-100. The student is notified and may receive a certificate automatically.',
});
add('get', '/api/instructor/submissions/{id}/file', 'Instructor', 'Download a student file', { access: 'instructor' });
add('get', '/api/instructor/dashboard', 'Instructor', 'Dashboard: enrolled students, completion rate, average quiz score, pending submissions', { access: 'instructor' });
add('get', '/api/instructor/courses/{courseId}/students', 'Instructor', 'Enrolled students of a course with progress', { access: 'instructor' });

/* ------------------------------- Admin ----------------------------- */
add('get', '/api/admin/stats', 'Admin', 'Platform statistics', { access: 'admin' });
add('get', '/api/admin/users', 'Admin', 'List users', { access: 'admin', query: ['role', 'approved', 'active', 'search', 'page', 'limit'] });
add('patch', '/api/admin/instructors/{id}/approve', 'Admin', 'Approve an instructor', { access: 'admin' });
add('patch', '/api/admin/users/{id}/status', 'Admin', 'Suspend or activate a user', {
  access: 'admin',
  body: { isActive: false },
  note: 'A suspended user cannot log in and old tokens stop working immediately. Admin accounts cannot be suspended.',
});
add('get', '/api/admin/courses', 'Admin', 'List all courses', { access: 'admin', query: ['status', 'search', 'page', 'limit'] });
add('patch', '/api/admin/courses/{id}/status', 'Admin', 'Change a course status', { access: 'admin', body: { status: 'archived' } });
add('get', '/api/admin/emails', 'Admin', 'Email queue log (no message bodies)', { access: 'admin', query: ['status', 'limit'] });
add('get', '/api/admin/certificates', 'Admin', 'List certificates', { access: 'admin', query: ['status', 'search'] });
add('patch', '/api/admin/certificates/{certificateId}/revoke', 'Admin', 'Revoke a certificate', {
  access: 'admin',
  body: { reason: 'Issued by mistake' },
  errors: { 404: 'Certificate not found', 409: 'Already revoked' },
});

/* --------------------------- Notifications ------------------------- */
add('get', '/api/notifications', 'Notifications', 'My notifications', { access: 'any', query: ['page', 'limit', 'unread'] });
add('get', '/api/notifications/unread-count', 'Notifications', 'Number shown on the bell', { access: 'any' });
add('patch', '/api/notifications/read-all', 'Notifications', 'Mark all as read', { access: 'any' });
add('patch', '/api/notifications/{id}/read', 'Notifications', 'Mark one as read', { access: 'any' });
add('delete', '/api/notifications/{id}', 'Notifications', 'Delete one notification', { access: 'any' });

module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'SkillForge LMS API',
    version: '1.0.0',
    description: [
      'REST API of the SkillForge Learning Management System (students, instructors, admins).',
      '',
      '**How to try it:** call `POST /api/auth/login`, copy the `token` from the answer, press the **Authorize** button and paste the token.',
      '',
      'Every error has the shape `{ "success": false, "message": "..." }`. Role checks happen on the server for every protected endpoint.',
    ].join('\n'),
  },
  servers: [{ url: process.env.API_PUBLIC_URL || `http://localhost:${PORT}` }],
  tags: ['Auth', 'Public catalog', 'Verification', 'Student', 'Instructor', 'Admin', 'Notifications'].map((name) => ({ name })),
  paths,
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
  },
};
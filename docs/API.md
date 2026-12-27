# SkillForge LMS: API Reference

Generated from `server/src/docs/openapi.js`. Live Swagger UI: `/api/docs`.

Protected endpoints need the header `Authorization: Bearer <token>`. Errors always look like `{ "success": false, "message": "..." }`.

## Auth

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/api/auth/register` | Public (no login) | Register a student or instructor |
| POST | `/api/auth/login` | Public (no login) | Log in and receive a JWT |
| POST | `/api/auth/forgot-password` | Public (no login) | Email a password reset link |
| POST | `/api/auth/reset-password/{token}` | Public (no login) | Set a new password with the emailed token |
| GET | `/api/auth/me` | Any logged-in user | Get the logged-in user |
| PUT | `/api/auth/profile` | Any logged-in user | Update name and avatar |

## Public catalog

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/health` | Public (no login) | Check that the API is running |
| GET | `/api/courses` | Public (no login) | Course catalog (published courses only) |
| GET | `/api/courses/categories` | Public (no login) | List the categories used by published courses |
| GET | `/api/courses/{id}` | Public (no login) | Course details with syllabus and instructor |

## Verification

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/verify/{certificateId}` | Public (no login) | Verify a certificate (public page) |

## Student

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/student/my-courses` | Student | My courses with progress percentage |
| POST | `/api/student/courses/{id}/enroll` | Student | Enroll in a published course |
| DELETE | `/api/student/courses/{id}/enroll` | Student | Unenroll (also clears progress) |
| GET | `/api/student/courses/{id}/learn` | Student | Lesson player data: syllabus with completed/locked flags, progress, resume lesson |
| GET | `/api/student/lessons/{id}` | Student | Open a lesson (content, previous and next lesson) |
| POST | `/api/student/lessons/{id}/complete` | Student | Mark a lesson as completed |
| GET | `/api/student/courses/{id}/quizzes` | Student | Quizzes of a course with attempts used and best score |
| POST | `/api/student/quizzes/{id}/start` | Student | Start a quiz attempt |
| GET | `/api/student/attempts/{id}` | Student | Reload a running attempt, or see the result and answer review of a finished one |
| POST | `/api/student/attempts/{id}/submit` | Student | Submit quiz answers |
| GET | `/api/student/courses/{id}/assignments` | Student | Assignments of a course with my submission and grade |
| POST | `/api/student/assignments/{id}/submit` | Student | Upload an assignment file |
| GET | `/api/student/assignments/{id}/submission` | Student | My submission with marks and feedback |
| GET | `/api/student/submissions/{id}/file` | Student | Download my own submitted file |
| GET | `/api/student/courses/{id}/certificate/eligibility` | Student | Which certificate requirements are met |
| POST | `/api/student/courses/{id}/certificate` | Student | Claim the certificate once all requirements are met |
| GET | `/api/student/certificates` | Student | My certificates |
| GET | `/api/student/certificates/{certificateId}/pdf` | Student | Download my certificate as a PDF |

## Instructor

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/api/instructor/courses` | Instructor (owner of the course) | Create a course (starts as draft) |
| GET | `/api/instructor/courses` | Instructor (owner of the course) | My courses |
| GET | `/api/instructor/courses/{id}` | Instructor (owner of the course) | One of my courses with modules and lessons |
| PUT | `/api/instructor/courses/{id}` | Instructor (owner of the course) | Edit a course |
| DELETE | `/api/instructor/courses/{id}` | Instructor (owner of the course) | Delete a course with its modules, lessons, quizzes and files |
| PATCH | `/api/instructor/courses/{id}/publish` | Instructor (owner of the course) | Publish a course |
| PATCH | `/api/instructor/courses/{id}/unpublish` | Instructor (owner of the course) | Move a course back to draft |
| PATCH | `/api/instructor/courses/{id}/archive` | Instructor (owner of the course) | Archive a course |
| POST | `/api/instructor/courses/{courseId}/modules` | Instructor (owner of the course) | Add a module |
| PUT | `/api/instructor/modules/{id}` | Instructor (owner of the course) | Rename a module |
| DELETE | `/api/instructor/modules/{id}` | Instructor (owner of the course) | Delete a module with its lessons |
| PATCH | `/api/instructor/modules/{id}/move` | Instructor (owner of the course) | Move a module up or down |
| POST | `/api/instructor/modules/{moduleId}/lessons` | Instructor (owner of the course) | Add a lesson |
| PUT | `/api/instructor/lessons/{id}` | Instructor (owner of the course) | Edit a lesson |
| DELETE | `/api/instructor/lessons/{id}` | Instructor (owner of the course) | Delete a lesson |
| PATCH | `/api/instructor/lessons/{id}/move` | Instructor (owner of the course) | Move a lesson up or down |
| POST | `/api/instructor/courses/{courseId}/quizzes` | Instructor (owner of the course) | Create a quiz |
| GET | `/api/instructor/courses/{courseId}/quizzes` | Instructor (owner of the course) | Quizzes of my course |
| GET | `/api/instructor/quizzes/{id}` | Instructor (owner of the course) | Full quiz including the correct answers |
| PUT | `/api/instructor/quizzes/{id}` | Instructor (owner of the course) | Edit a quiz |
| DELETE | `/api/instructor/quizzes/{id}` | Instructor (owner of the course) | Delete a quiz with its attempts |
| POST | `/api/instructor/courses/{courseId}/assignments` | Instructor (owner of the course) | Create an assignment |
| GET | `/api/instructor/courses/{courseId}/assignments` | Instructor (owner of the course) | Assignments with submission counts |
| PUT | `/api/instructor/assignments/{id}` | Instructor (owner of the course) | Edit an assignment |
| DELETE | `/api/instructor/assignments/{id}` | Instructor (owner of the course) | Delete an assignment with its submissions and files |
| GET | `/api/instructor/assignments/{id}/submissions` | Instructor (owner of the course) | List submissions of an assignment |
| PATCH | `/api/instructor/submissions/{id}/grade` | Instructor (owner of the course) | Grade a submission |
| GET | `/api/instructor/submissions/{id}/file` | Instructor (owner of the course) | Download a student file |
| GET | `/api/instructor/dashboard` | Instructor (owner of the course) | Dashboard: enrolled students, completion rate, average quiz score, pending submissions |
| GET | `/api/instructor/courses/{courseId}/students` | Instructor (owner of the course) | Enrolled students of a course with progress |

## Admin

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/admin/stats` | Admin | Platform statistics |
| GET | `/api/admin/users` | Admin | List users |
| PATCH | `/api/admin/instructors/{id}/approve` | Admin | Approve an instructor |
| PATCH | `/api/admin/users/{id}/status` | Admin | Suspend or activate a user |
| GET | `/api/admin/courses` | Admin | List all courses |
| PATCH | `/api/admin/courses/{id}/status` | Admin | Change a course status |
| GET | `/api/admin/emails` | Admin | Email queue log (no message bodies) |
| GET | `/api/admin/certificates` | Admin | List certificates |
| PATCH | `/api/admin/certificates/{certificateId}/revoke` | Admin | Revoke a certificate |

## Notifications

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/notifications` | Any logged-in user | My notifications |
| GET | `/api/notifications/unread-count` | Any logged-in user | Number shown on the bell |
| PATCH | `/api/notifications/read-all` | Any logged-in user | Mark all as read |
| PATCH | `/api/notifications/{id}/read` | Any logged-in user | Mark one as read |
| DELETE | `/api/notifications/{id}` | Any logged-in user | Delete one notification |

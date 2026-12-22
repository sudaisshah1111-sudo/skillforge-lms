const router = require('express').Router();
const { protect, authorize } = require('../middleware/auth');
const upload = require('../middleware/upload');
const { enroll, unenroll, getMyCourses } = require('../controllers/studentController');
const { getLearnData, getLesson, completeLesson } = require('../controllers/learningController');
const attempts = require('../controllers/attemptController');
const work = require('../controllers/studentAssignmentController');

// Every route here needs login AND the student role
router.use(protect, authorize('student'));

router.get('/my-courses', getMyCourses);
router.route('/courses/:id/enroll').post(enroll).delete(unenroll);

// Lesson player
router.get('/courses/:id/learn', getLearnData);
router.get('/lessons/:id', getLesson);
router.post('/lessons/:id/complete', completeLesson);

// Quizzes
router.get('/courses/:id/quizzes', attempts.listCourseQuizzes);
router.post('/quizzes/:id/start', attempts.startAttempt);
router.get('/attempts/:id', attempts.getAttempt);
router.post('/attempts/:id/submit', attempts.submitAttempt);

// Assignments (the upload middleware only runs after login + student role are checked)
router.get('/courses/:id/assignments', work.listCourseAssignments);
router.post('/assignments/:id/submit', upload, work.submitAssignment);
router.get('/assignments/:id/submission', work.getMySubmission);
router.get('/submissions/:id/file', work.downloadMyFile);

module.exports = router;
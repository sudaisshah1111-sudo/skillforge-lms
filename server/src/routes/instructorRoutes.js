const router = require('express').Router();
const { protect, authorize } = require('../middleware/auth');
const course = require('../controllers/courseController');
const content = require('../controllers/contentController');
const quiz = require('../controllers/quizController');
const assignment = require('../controllers/assignmentController');
const dashboard = require('../controllers/dashboardController');


router.use(protect, authorize('instructor'));


router.route('/courses').post(course.createCourse).get(course.getMyCourses);
router
  .route('/courses/:id')
  .get(course.getMyCourse)
  .put(course.updateCourse)
  .delete(course.deleteCourse);
router.patch('/courses/:id/publish', course.publishCourse);
router.patch('/courses/:id/unpublish', course.unpublishCourse);
router.patch('/courses/:id/archive', course.archiveCourse);


router.post('/courses/:courseId/modules', content.addModule);
router.route('/modules/:id').put(content.updateModule).delete(content.deleteModule);
router.patch('/modules/:id/move', content.moveModule);


router.post('/modules/:moduleId/lessons', content.addLesson);
router.route('/lessons/:id').put(content.updateLesson).delete(content.deleteLesson);
router.patch('/lessons/:id/move', content.moveLesson);


router.route('/courses/:courseId/quizzes').post(quiz.createQuiz).get(quiz.listQuizzes);
router.route('/quizzes/:id').get(quiz.getQuiz).put(quiz.updateQuiz).delete(quiz.deleteQuiz);


router
  .route('/courses/:courseId/assignments')
  .post(assignment.createAssignment)
  .get(assignment.listAssignments);
router.route('/assignments/:id').put(assignment.updateAssignment).delete(assignment.deleteAssignment);
router.get('/assignments/:id/submissions', assignment.listSubmissions);
router.patch('/submissions/:id/grade', assignment.gradeSubmission);
router.get('/submissions/:id/file', assignment.downloadSubmission);


router.get('/dashboard', dashboard.instructorDashboard);
router.get('/courses/:courseId/students', dashboard.courseStudents);

module.exports = router;
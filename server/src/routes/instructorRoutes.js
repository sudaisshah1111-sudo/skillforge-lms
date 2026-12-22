const router = require('express').Router();
const { protect, authorize } = require('../middleware/auth');
const course = require('../controllers/courseController');
const content = require('../controllers/contentController');
const quiz = require('../controllers/quizController');

// Every route here needs login AND the instructor role
router.use(protect, authorize('instructor'));

// Courses
router.route('/courses').post(course.createCourse).get(course.getMyCourses);
router
  .route('/courses/:id')
  .get(course.getMyCourse)
  .put(course.updateCourse)
  .delete(course.deleteCourse);
router.patch('/courses/:id/publish', course.publishCourse);
router.patch('/courses/:id/unpublish', course.unpublishCourse);
router.patch('/courses/:id/archive', course.archiveCourse);

// Modules
router.post('/courses/:courseId/modules', content.addModule);
router.route('/modules/:id').put(content.updateModule).delete(content.deleteModule);
router.patch('/modules/:id/move', content.moveModule);

// Lessons
router.post('/modules/:moduleId/lessons', content.addLesson);
router.route('/lessons/:id').put(content.updateLesson).delete(content.deleteLesson);
router.patch('/lessons/:id/move', content.moveLesson);

// Quizzes
router.route('/courses/:courseId/quizzes').post(quiz.createQuiz).get(quiz.listQuizzes);
router.route('/quizzes/:id').get(quiz.getQuiz).put(quiz.updateQuiz).delete(quiz.deleteQuiz);

module.exports = router;
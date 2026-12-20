const router = require('express').Router();
const { protect, authorize } = require('../middleware/auth');
const course = require('../controllers/courseController');
const content = require('../controllers/contentController');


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

module.exports = router;
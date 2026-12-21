const router = require('express').Router();
const { protect, authorize } = require('../middleware/auth');
const { enroll, unenroll, getMyCourses } = require('../controllers/studentController');
const { getLearnData, getLesson, completeLesson } = require('../controllers/learningController');


router.use(protect, authorize('student'));

router.get('/my-courses', getMyCourses);
router.route('/courses/:id/enroll').post(enroll).delete(unenroll);


router.get('/courses/:id/learn', getLearnData);
router.get('/lessons/:id', getLesson);
router.post('/lessons/:id/complete', completeLesson);

module.exports = router;
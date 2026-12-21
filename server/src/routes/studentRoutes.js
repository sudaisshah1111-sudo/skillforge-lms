const router = require('express').Router();
const { protect, authorize } = require('../middleware/auth');
const { enroll, unenroll, getMyCourses } = require('../controllers/studentController');


router.use(protect, authorize('student'));

router.get('/my-courses', getMyCourses);
router.route('/courses/:id/enroll').post(enroll).delete(unenroll);

module.exports = router;
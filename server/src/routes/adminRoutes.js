const router = require('express').Router();
const { listUsers, approveInstructor } = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');


router.use(protect, authorize('admin'));

router.get('/users', listUsers);
router.patch('/instructors/:id/approve', approveInstructor);

module.exports = router;
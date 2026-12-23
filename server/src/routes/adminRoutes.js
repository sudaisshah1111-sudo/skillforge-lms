const router = require('express').Router();
const admin = require('../controllers/adminController');
const certificates = require('../controllers/certificateController');
const { adminStats } = require('../controllers/dashboardController');
const { protect, authorize } = require('../middleware/auth');

// Every admin route requires login AND the admin role
router.use(protect, authorize('admin'));

router.get('/stats', adminStats);

// Users
router.get('/users', admin.listUsers);
router.patch('/instructors/:id/approve', admin.approveInstructor);
router.patch('/users/:id/status', admin.setUserStatus);

// Courses
router.get('/courses', admin.listCourses);
router.patch('/courses/:id/status', admin.setCourseStatus);

// Email log
router.get('/emails', admin.listEmails);

// Certificates
router.get('/certificates', certificates.adminListCertificates);
router.patch('/certificates/:certificateId/revoke', certificates.adminRevokeCertificate);

module.exports = router;
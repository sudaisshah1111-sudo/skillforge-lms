const router = require('express').Router();
const { listUsers, approveInstructor } = require('../controllers/adminController');
const certificates = require('../controllers/certificateController');
const { protect, authorize } = require('../middleware/auth');


router.use(protect, authorize('admin'));

router.get('/users', listUsers);
router.patch('/instructors/:id/approve', approveInstructor);


router.get('/certificates', certificates.adminListCertificates);
router.patch('/certificates/:certificateId/revoke', certificates.adminRevokeCertificate);

module.exports = router;
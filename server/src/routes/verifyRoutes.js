const router = require('express').Router();
const { verifyCertificate } = require('../controllers/certificateController');


router.get('/:certificateId', verifyCertificate);

module.exports = router;
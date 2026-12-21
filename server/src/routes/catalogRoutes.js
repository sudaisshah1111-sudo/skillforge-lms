const router = require('express').Router();
const optionalAuth = require('../middleware/optionalAuth');
const { getCatalog, getCategories, getCourseDetails } = require('../controllers/catalogController');


router.get('/', getCatalog);
router.get('/categories', getCategories); // must stay above "/:id"
router.get('/:id', optionalAuth, getCourseDetails);

module.exports = router;
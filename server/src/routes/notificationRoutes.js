const router = require('express').Router();
const { protect } = require('../middleware/auth');
const n = require('../controllers/notificationController');


router.use(protect);

router.get('/', n.listNotifications);
router.get('/unread-count', n.getUnreadCount);
router.patch('/read-all', n.markAllRead); // must stay above "/:id/read"
router.patch('/:id/read', n.markRead);
router.delete('/:id', n.deleteNotification);

module.exports = router;
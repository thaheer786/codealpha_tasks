const express = require('express');
const userController = require('../controllers/userController');
const { protect, optionalAuth } = require('../middleware/auth');
const { validateObjectId } = require('../middleware/validate');
const { upload } = require('../middleware/upload');

const router = express.Router();

// Static routes registered before dynamic parameter routes
router.get('/search', optionalAuth, userController.searchUsers);
router.get('/suggestions', protect, userController.getSuggestedUsers);
router.patch(
  '/profile',
  protect,
  upload.fields([
    { name: 'profilePicture', maxCount: 1 },
    { name: 'coverImage', maxCount: 1 }
  ]),
  userController.updateProfile
);

router.get('/:id/followers', optionalAuth, validateObjectId('id'), userController.getFollowers);
router.get('/:id/following', optionalAuth, validateObjectId('id'), userController.getFollowing);
router.post('/:id/follow', protect, validateObjectId('id'), userController.followUser);
router.delete('/:id/follow', protect, validateObjectId('id'), userController.unfollowUser);
router.get('/:username', optionalAuth, userController.getUserByUsername);

module.exports = router;

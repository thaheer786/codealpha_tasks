const express = require('express');
const postController = require('../controllers/postController');
const likeController = require('../controllers/likeController');
const commentController = require('../controllers/commentController');
const bookmarkController = require('../controllers/bookmarkController');
const { protect, optionalAuth } = require('../middleware/auth');
const { validateObjectId } = require('../middleware/validate');
const { upload } = require('../middleware/upload');

const router = express.Router();

// Static routes first
router.post('/', protect, upload.single('image'), postController.createPost);
router.get('/feed', protect, postController.getFeed);
router.get('/explore', optionalAuth, postController.getExplorePosts);
router.get('/trending-hashtags', optionalAuth, postController.getTrendingHashtags);
router.get('/user/:userId', optionalAuth, validateObjectId('userId'), postController.getUserPosts);

// Post CRUD by ID
router.get('/:id', optionalAuth, validateObjectId('id'), postController.getPostById);
router.patch('/:id', protect, validateObjectId('id'), upload.single('image'), postController.updatePost);
router.delete('/:id', protect, validateObjectId('id'), postController.deletePost);

// Likes
router.post('/:id/like', protect, validateObjectId('id'), likeController.likePost);
router.delete('/:id/like', protect, validateObjectId('id'), likeController.unlikePost);
router.get('/:id/likes', optionalAuth, validateObjectId('id'), likeController.getPostLikes);

// Comments
router.post('/:id/comments', protect, validateObjectId('id'), commentController.addComment);
router.get('/:id/comments', optionalAuth, validateObjectId('id'), commentController.getPostComments);

// Bookmarks
router.post('/:id/bookmark', protect, validateObjectId('id'), bookmarkController.bookmarkPost);
router.delete('/:id/bookmark', protect, validateObjectId('id'), bookmarkController.removeBookmark);

module.exports = router;

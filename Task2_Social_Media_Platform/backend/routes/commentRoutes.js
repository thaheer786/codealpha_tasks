const express = require('express');
const commentController = require('../controllers/commentController');
const { protect } = require('../middleware/auth');
const { validateObjectId } = require('../middleware/validate');

const router = express.Router();

router.patch('/:id', protect, validateObjectId('id'), commentController.updateComment);
router.delete('/:id', protect, validateObjectId('id'), commentController.deleteComment);

module.exports = router;

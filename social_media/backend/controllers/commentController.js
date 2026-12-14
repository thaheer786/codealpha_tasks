const Post = require('../models/Post');
const Comment = require('../models/Comment');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sanitizeText } = require('../utils/sanitize');
const { createNotification } = require('../services/notificationService');

function formatComment(commentDoc, viewerId = null) {
  const c = typeof commentDoc.toObject === 'function' ? commentDoc.toObject() : { ...commentDoc };
  const userDoc = c.userId && typeof c.userId === 'object' ? c.userId : null;
  const userIdStr = userDoc ? userDoc._id.toString() : String(c.userId);

  return {
    _id: c._id.toString(),
    postId: c.postId.toString(),
    userId: userIdStr,
    user: userDoc
      ? {
          _id: userDoc._id.toString(),
          fullName: userDoc.fullName,
          username: userDoc.username,
          profilePicture: userDoc.profilePicture || ''
        }
      : null,
    content: c.content,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
    isOwner: Boolean(viewerId && userIdStr === viewerId.toString())
  };
}

const addComment = asyncHandler(async (req, res, next) => {
  const post = await Post.findById(req.params.id).select('_id authorId').lean();
  if (!post) {
    return next(new AppError('Post not found.', 404));
  }

  const content = sanitizeText(req.body.content || '');
  if (!content) {
    return next(new AppError('Comment cannot be empty.', 400));
  }
  if (content.length > 1000) {
    return next(new AppError('Comment cannot exceed 1000 characters.', 400));
  }

  const comment = await Comment.create({
    postId: post._id,
    userId: req.user._id,
    content
  });

  await comment.populate('userId', 'fullName username profilePicture');
  await createNotification({
    recipientId: post.authorId,
    senderId: req.user._id,
    type: 'comment',
    postId: post._id
  });

  const commentsCount = await Comment.countDocuments({ postId: post._id });

  return res.status(201).json({
    success: true,
    message: 'Comment added.',
    comment: formatComment(comment, req.user._id),
    commentsCount
  });
});

const getPostComments = asyncHandler(async (req, res, next) => {
  const post = await Post.findById(req.params.id).select('_id').lean();
  if (!post) {
    return next(new AppError('Post not found.', 404));
  }

  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 50);
  const skip = (page - 1) * limit;

  const [comments, total] = await Promise.all([
    Comment.find({ postId: post._id })
      .sort({ createdAt: 1 })
      .skip(skip)
      .limit(limit)
      .populate('userId', 'fullName username profilePicture'),
    Comment.countDocuments({ postId: post._id })
  ]);

  return res.status(200).json({
    success: true,
    comments: comments.map((c) => formatComment(c, req.user?._id)),
    pagination: {
      page,
      limit,
      total,
      hasMore: skip + comments.length < total
    }
  });
});

const updateComment = asyncHandler(async (req, res, next) => {
  const comment = await Comment.findById(req.params.id);
  if (!comment) {
    return next(new AppError('Comment not found.', 404));
  }

  if (comment.userId.toString() !== req.user._id.toString()) {
    return next(new AppError('You are not authorized to edit this comment.', 403));
  }

  const content = sanitizeText(req.body.content || '');
  if (!content) {
    return next(new AppError('Comment cannot be empty.', 400));
  }
  if (content.length > 1000) {
    return next(new AppError('Comment cannot exceed 1000 characters.', 400));
  }

  comment.content = content;
  await comment.save();
  await comment.populate('userId', 'fullName username profilePicture');

  return res.status(200).json({
    success: true,
    message: 'Comment updated.',
    comment: formatComment(comment, req.user._id)
  });
});

const deleteComment = asyncHandler(async (req, res, next) => {
  const comment = await Comment.findById(req.params.id);
  if (!comment) {
    return next(new AppError('Comment not found.', 404));
  }

  if (comment.userId.toString() !== req.user._id.toString()) {
    return next(new AppError('You are not authorized to delete this comment.', 403));
  }

  const { postId } = comment;
  await Comment.deleteOne({ _id: comment._id });
  const commentsCount = await Comment.countDocuments({ postId });

  return res.status(200).json({
    success: true,
    message: 'Comment deleted.',
    commentsCount
  });
});

module.exports = {
  addComment,
  getPostComments,
  updateComment,
  deleteComment
};

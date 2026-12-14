const Post = require('../models/Post');
const Like = require('../models/Like');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { createNotification } = require('../services/notificationService');
const { attachFollowState } = require('../services/userService');

const likePost = asyncHandler(async (req, res, next) => {
  const post = await Post.findById(req.params.id).select('_id authorId').lean();
  if (!post) {
    return next(new AppError('Post not found.', 404));
  }

  const existing = await Like.exists({ postId: post._id, userId: req.user._id });
  if (existing) {
    return next(new AppError('You have already liked this post.', 409));
  }

  await Like.create({ postId: post._id, userId: req.user._id });
  await createNotification({
    recipientId: post.authorId,
    senderId: req.user._id,
    type: 'like',
    postId: post._id
  });

  const likesCount = await Like.countDocuments({ postId: post._id });

  return res.status(201).json({
    success: true,
    message: 'Post liked.',
    isLiked: true,
    likesCount
  });
});

const unlikePost = asyncHandler(async (req, res, next) => {
  const post = await Post.findById(req.params.id).select('_id').lean();
  if (!post) {
    return next(new AppError('Post not found.', 404));
  }

  await Like.deleteOne({ postId: post._id, userId: req.user._id });
  const likesCount = await Like.countDocuments({ postId: post._id });

  return res.status(200).json({
    success: true,
    message: 'Post unliked.',
    isLiked: false,
    likesCount
  });
});

const getPostLikes = asyncHandler(async (req, res, next) => {
  const post = await Post.findById(req.params.id).select('_id').lean();
  if (!post) {
    return next(new AppError('Post not found.', 404));
  }

  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 50);
  const skip = (page - 1) * limit;

  const [likes, total] = await Promise.all([
    Like.find({ postId: post._id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('userId', 'fullName username bio profilePicture')
      .lean(),
    Like.countDocuments({ postId: post._id })
  ]);

  const users = likes.map((l) => l.userId).filter(Boolean);
  const enriched = await attachFollowState(users, req.user?._id);

  return res.status(200).json({
    success: true,
    users: enriched,
    pagination: {
      page,
      limit,
      total,
      hasMore: skip + enriched.length < total
    }
  });
});

module.exports = {
  likePost,
  unlikePost,
  getPostLikes
};

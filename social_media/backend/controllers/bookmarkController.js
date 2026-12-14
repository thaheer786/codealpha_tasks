const Bookmark = require('../models/Bookmark');
const Post = require('../models/Post');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { hydratePosts } = require('../services/postService');

const getBookmarks = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 30);
  const skip = (page - 1) * limit;

  const [bookmarks, total] = await Promise.all([
    Bookmark.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate({
        path: 'postId',
        populate: { path: 'authorId', select: 'fullName username profilePicture' }
      }),
    Bookmark.countDocuments({ userId: req.user._id })
  ]);

  const validPosts = bookmarks.map((b) => b.postId).filter(Boolean);
  const hydrated = await hydratePosts(validPosts, req.user._id);

  return res.status(200).json({
    success: true,
    posts: hydrated,
    pagination: {
      page,
      limit,
      total,
      hasMore: skip + bookmarks.length < total
    }
  });
});

const bookmarkPost = asyncHandler(async (req, res, next) => {
  const post = await Post.findById(req.params.id).select('_id').lean();
  if (!post) {
    return next(new AppError('Post not found.', 404));
  }

  const existing = await Bookmark.exists({ userId: req.user._id, postId: post._id });
  if (existing) {
    return next(new AppError('Post is already bookmarked.', 409));
  }

  await Bookmark.create({ userId: req.user._id, postId: post._id });

  return res.status(201).json({
    success: true,
    message: 'Post saved to bookmarks.',
    isBookmarked: true
  });
});

const removeBookmark = asyncHandler(async (req, res, next) => {
  const post = await Post.findById(req.params.id).select('_id').lean();
  if (!post) {
    return next(new AppError('Post not found.', 404));
  }

  await Bookmark.deleteOne({ userId: req.user._id, postId: post._id });

  return res.status(200).json({
    success: true,
    message: 'Post removed from bookmarks.',
    isBookmarked: false
  });
});

module.exports = {
  getBookmarks,
  bookmarkPost,
  removeBookmark
};

const Post = require('../models/Post');
const Follower = require('../models/Follower');
const Like = require('../models/Like');
const Comment = require('../models/Comment');
const Bookmark = require('../models/Bookmark');
const Notification = require('../models/Notification');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sanitizeText } = require('../utils/sanitize');
const { extractHashtags } = require('../utils/hashtags');
const { saveImage, deleteLocalImageIfOwned } = require('../services/uploadService');
const { hydratePosts } = require('../services/postService');

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const createPost = asyncHandler(async (req, res, next) => {
  const content = sanitizeText(req.body.content || '');
  const imageFile = req.file;

  if (!content && !imageFile) {
    return next(new AppError('Post must include either text content or an image.', 400));
  }

  if (content.length > 2000) {
    return next(new AppError('Post content cannot exceed 2000 characters.', 400));
  }

  const imageUrl = imageFile ? await saveImage(imageFile, 'posts') : '';
  const hashtags = extractHashtags(content);

  const post = await Post.create({
    authorId: req.user._id,
    content,
    image: imageUrl,
    hashtags
  });

  await post.populate('authorId', 'fullName username profilePicture');
  const [hydrated] = await hydratePosts([post], req.user._id);

  return res.status(201).json({
    success: true,
    message: 'Post published successfully.',
    post: hydrated
  });
});

const getFeed = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 30);
  const skip = (page - 1) * limit;

  const followingDocs = await Follower.find({ followerId: req.user._id })
    .select('followingId')
    .lean();
  const authorIds = [req.user._id, ...followingDocs.map((f) => f.followingId)];

  const filter = { authorId: { $in: authorIds } };
  const [posts, total] = await Promise.all([
    Post.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('authorId', 'fullName username profilePicture'),
    Post.countDocuments(filter)
  ]);

  const hydrated = await hydratePosts(posts, req.user._id);

  return res.status(200).json({
    success: true,
    posts: hydrated,
    pagination: {
      page,
      limit,
      total,
      hasMore: skip + hydrated.length < total
    }
  });
});

const getExplorePosts = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 30);
  const skip = (page - 1) * limit;
  const q = sanitizeText(req.query.q || '');
  const hashtag = sanitizeText(req.query.hashtag || '')
    .replace(/^#/, '')
    .toLowerCase();
  const sort = req.query.sort === 'popular' ? 'popular' : 'recent';

  const filter = {};
  if (hashtag) {
    filter.hashtags = hashtag;
  }
  if (q) {
    const regex = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ content: regex }, { hashtags: regex }];
  }

  let posts = [];
  let total = 0;

  if (sort === 'popular') {
    const [aggResult, countResult] = await Promise.all([
      Post.aggregate([
        { $match: filter },
        {
          $lookup: {
            from: 'likes',
            localField: '_id',
            foreignField: 'postId',
            as: 'likesArr'
          }
        },
        {
          $lookup: {
            from: 'comments',
            localField: '_id',
            foreignField: 'postId',
            as: 'commentsArr'
          }
        },
        {
          $addFields: {
            popularityScore: {
              $add: [{ $size: '$likesArr' }, { $multiply: [{ $size: '$commentsArr' }, 2] }]
            }
          }
        },
        { $sort: { popularityScore: -1, createdAt: -1 } },
        { $skip: skip },
        { $limit: limit },
        { $project: { likesArr: 0, commentsArr: 0, popularityScore: 0 } }
      ]),
      Post.countDocuments(filter)
    ]);

    total = countResult;
    posts = await Post.populate(aggResult, {
      path: 'authorId',
      select: 'fullName username profilePicture'
    });
  } else {
    const [docs, countResult] = await Promise.all([
      Post.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('authorId', 'fullName username profilePicture'),
      Post.countDocuments(filter)
    ]);
    posts = docs;
    total = countResult;
  }

  const hydrated = await hydratePosts(posts, req.user?._id);

  return res.status(200).json({
    success: true,
    posts: hydrated,
    pagination: {
      page,
      limit,
      total,
      hasMore: skip + hydrated.length < total
    }
  });
});

const getTrendingHashtags = asyncHandler(async (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 8, 1), 20);

  const trending = await Post.aggregate([
    { $match: { hashtags: { $exists: true, $ne: [] } } },
    { $unwind: '$hashtags' },
    {
      $group: {
        _id: '$hashtags',
        count: { $sum: 1 },
        latestAt: { $max: '$createdAt' }
      }
    },
    { $sort: { count: -1, latestAt: -1 } },
    { $limit: limit },
    {
      $project: {
        _id: 0,
        tag: '$_id',
        count: 1
      }
    }
  ]);

  return res.status(200).json({
    success: true,
    hashtags: trending
  });
});

const getUserPosts = asyncHandler(async (req, res, next) => {
  const targetUser = await User.findById(req.params.userId).select('_id').lean();
  if (!targetUser) {
    return next(new AppError('User not found.', 404));
  }

  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 30);
  const skip = (page - 1) * limit;

  const filter = { authorId: targetUser._id };
  const [posts, total] = await Promise.all([
    Post.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('authorId', 'fullName username profilePicture'),
    Post.countDocuments(filter)
  ]);

  const hydrated = await hydratePosts(posts, req.user?._id);

  return res.status(200).json({
    success: true,
    posts: hydrated,
    pagination: {
      page,
      limit,
      total,
      hasMore: skip + hydrated.length < total
    }
  });
});

const getPostById = asyncHandler(async (req, res, next) => {
  const post = await Post.findById(req.params.id).populate(
    'authorId',
    'fullName username profilePicture'
  );
  if (!post) {
    return next(new AppError('Post not found.', 404));
  }

  const [hydrated] = await hydratePosts([post], req.user?._id);
  return res.status(200).json({
    success: true,
    post: hydrated
  });
});

const updatePost = asyncHandler(async (req, res, next) => {
  const post = await Post.findById(req.params.id);
  if (!post) {
    return next(new AppError('Post not found.', 404));
  }

  if (post.authorId.toString() !== req.user._id.toString()) {
    return next(new AppError('You are not authorized to edit this post.', 403));
  }

  const nextContent =
    req.body.content !== undefined ? sanitizeText(req.body.content) : post.content;
  const removeImage = req.body.removeImage === 'true' || req.body.removeImage === true;
  const imageFile = req.file;

  if (nextContent.length > 2000) {
    return next(new AppError('Post content cannot exceed 2000 characters.', 400));
  }

  let nextImage = post.image;
  if (imageFile) {
    nextImage = await saveImage(imageFile, 'posts');
    await deleteLocalImageIfOwned(post.image);
  } else if (removeImage) {
    await deleteLocalImageIfOwned(post.image);
    nextImage = '';
  }

  if (!nextContent && !nextImage) {
    return next(new AppError('Post must include either text content or an image.', 400));
  }

  post.content = nextContent;
  post.image = nextImage;
  post.hashtags = extractHashtags(nextContent);
  await post.save();

  await post.populate('authorId', 'fullName username profilePicture');
  const [hydrated] = await hydratePosts([post], req.user._id);

  return res.status(200).json({
    success: true,
    message: 'Post updated successfully.',
    post: hydrated
  });
});

const deletePost = asyncHandler(async (req, res, next) => {
  const post = await Post.findById(req.params.id);
  if (!post) {
    return next(new AppError('Post not found.', 404));
  }

  if (post.authorId.toString() !== req.user._id.toString()) {
    return next(new AppError('You are not authorized to delete this post.', 403));
  }

  await deleteLocalImageIfOwned(post.image);

  await Promise.all([
    Post.deleteOne({ _id: post._id }),
    Like.deleteMany({ postId: post._id }),
    Comment.deleteMany({ postId: post._id }),
    Bookmark.deleteMany({ postId: post._id }),
    Notification.deleteMany({ postId: post._id })
  ]);

  return res.status(200).json({
    success: true,
    message: 'Post deleted successfully.'
  });
});

module.exports = {
  createPost,
  getFeed,
  getExplorePosts,
  getTrendingHashtags,
  getUserPosts,
  getPostById,
  updatePost,
  deletePost
};

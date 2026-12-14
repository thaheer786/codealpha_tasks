const User = require('../models/User');
const Follower = require('../models/Follower');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sanitizeText, sanitizeUrl } = require('../utils/sanitize');
const { saveImage, deleteLocalImageIfOwned } = require('../services/uploadService');
const { buildUserProfile, attachFollowState } = require('../services/userService');
const { createNotification } = require('../services/notificationService');

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const searchUsers = asyncHandler(async (req, res) => {
  const rawQuery = sanitizeText(req.query.q || '');
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 12, 1), 30);
  const skip = (page - 1) * limit;

  if (!rawQuery) {
    return res.status(200).json({
      success: true,
      users: [],
      pagination: { page, limit, total: 0, hasMore: false }
    });
  }

  const regex = new RegExp(escapeRegex(rawQuery), 'i');
  const filter = {
    $or: [{ fullName: regex }, { username: regex }]
  };

  const [users, total] = await Promise.all([
    User.find(filter)
      .select('fullName username bio profilePicture createdAt')
      .sort({ fullName: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter)
  ]);

  const enriched = await attachFollowState(users, req.user?._id);

  return res.status(200).json({
    success: true,
    users: enriched,
    pagination: {
      page,
      limit,
      total,
      hasMore: skip + users.length < total
    }
  });
});

const getSuggestedUsers = asyncHandler(async (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 5, 1), 20);
  const viewerId = req.user._id;

  const followingDocs = await Follower.find({ followerId: viewerId })
    .select('followingId')
    .lean();
  const excludedIds = [viewerId, ...followingDocs.map((f) => f.followingId)];

  const candidates = await User.find({ _id: { $nin: excludedIds } })
    .select('fullName username bio profilePicture createdAt')
    .sort({ createdAt: -1 })
    .limit(limit * 3)
    .lean();

  const enriched = await attachFollowState(candidates, viewerId);
  enriched.sort((a, b) => b.followersCount - a.followersCount);

  return res.status(200).json({
    success: true,
    users: enriched.slice(0, limit)
  });
});

const getUserByUsername = asyncHandler(async (req, res, next) => {
  const username = sanitizeText(req.params.username).toLowerCase();
  const user = await User.findOne({ username });

  if (!user) {
    return next(new AppError('User not found.', 404));
  }

  const profile = await buildUserProfile(user, req.user?._id);
  return res.status(200).json({
    success: true,
    user: profile
  });
});

const updateProfile = asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    return next(new AppError('User account not found.', 404));
  }

  if (req.body.fullName !== undefined) {
    const fullName = sanitizeText(req.body.fullName);
    if (fullName.length < 2) {
      return next(new AppError('Full name must be at least 2 characters.', 400));
    }
    user.fullName = fullName;
  }

  if (req.body.username !== undefined) {
    const nextUsername = sanitizeText(req.body.username).toLowerCase();
    if (!/^[a-z0-9_]{3,30}$/.test(nextUsername)) {
      return next(
        new AppError(
          'Username must be 3-30 characters and contain only lowercase letters, numbers, and underscores.',
          400
        )
      );
    }
    if (nextUsername !== user.username) {
      const existing = await User.findOne({ username: nextUsername, _id: { $ne: user._id } }).lean();
      if (existing) {
        return next(new AppError('This username is already taken.', 409));
      }
      user.username = nextUsername;
    }
  }

  if (req.body.bio !== undefined) {
    user.bio = sanitizeText(req.body.bio).slice(0, 240);
  }

  if (req.body.location !== undefined) {
    user.location = sanitizeText(req.body.location).slice(0, 80);
  }

  if (req.body.website !== undefined) {
    const rawWebsite = String(req.body.website || '').trim();
    if (!rawWebsite) {
      user.website = '';
    } else {
      const cleanedUrl = sanitizeUrl(rawWebsite);
      if (!cleanedUrl) {
        return next(new AppError('Please provide a valid website URL (http or https).', 400));
      }
      user.website = cleanedUrl;
    }
  }

  const profileFile = req.files?.profilePicture?.[0];
  const coverFile = req.files?.coverImage?.[0];

  if (req.body.removeProfilePicture === 'true' && !profileFile) {
    await deleteLocalImageIfOwned(user.profilePicture);
    user.profilePicture = '';
  }

  if (req.body.removeCoverImage === 'true' && !coverFile) {
    await deleteLocalImageIfOwned(user.coverImage);
    user.coverImage = '';
  }

  if (profileFile) {
    const uploadedAvatar = await saveImage(profileFile, 'avatars');
    await deleteLocalImageIfOwned(user.profilePicture);
    user.profilePicture = uploadedAvatar;
  }

  if (coverFile) {
    const uploadedCover = await saveImage(coverFile, 'covers');
    await deleteLocalImageIfOwned(user.coverImage);
    user.coverImage = uploadedCover;
  }

  await user.save();
  const profile = await buildUserProfile(user, user._id);

  return res.status(200).json({
    success: true,
    message: 'Profile updated successfully.',
    user: profile
  });
});

const getFollowers = asyncHandler(async (req, res, next) => {
  const targetUser = await User.findById(req.params.id).select('_id').lean();
  if (!targetUser) {
    return next(new AppError('User not found.', 404));
  }

  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 50);
  const skip = (page - 1) * limit;

  const [relations, total] = await Promise.all([
    Follower.find({ followingId: targetUser._id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('followerId', 'fullName username bio profilePicture')
      .lean(),
    Follower.countDocuments({ followingId: targetUser._id })
  ]);

  const followerUsers = relations.map((r) => r.followerId).filter(Boolean);
  const enriched = await attachFollowState(followerUsers, req.user?._id);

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

const getFollowing = asyncHandler(async (req, res, next) => {
  const targetUser = await User.findById(req.params.id).select('_id').lean();
  if (!targetUser) {
    return next(new AppError('User not found.', 404));
  }

  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 50);
  const skip = (page - 1) * limit;

  const [relations, total] = await Promise.all([
    Follower.find({ followerId: targetUser._id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('followingId', 'fullName username bio profilePicture')
      .lean(),
    Follower.countDocuments({ followerId: targetUser._id })
  ]);

  const followingUsers = relations.map((r) => r.followingId).filter(Boolean);
  const enriched = await attachFollowState(followingUsers, req.user?._id);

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

const followUser = asyncHandler(async (req, res, next) => {
  const targetId = req.params.id;
  const followerId = req.user._id;

  if (targetId === followerId.toString()) {
    return next(new AppError('You cannot follow yourself.', 400));
  }

  const targetUser = await User.findById(targetId).select('_id').lean();
  if (!targetUser) {
    return next(new AppError('User not found.', 404));
  }

  const existing = await Follower.exists({ followerId, followingId: targetId });
  if (existing) {
    return next(new AppError('You are already following this user.', 409));
  }

  await Follower.create({ followerId, followingId: targetId });
  await createNotification({
    recipientId: targetId,
    senderId: followerId,
    type: 'follow'
  });

  const followersCount = await Follower.countDocuments({ followingId: targetId });

  return res.status(201).json({
    success: true,
    message: 'User followed successfully.',
    isFollowing: true,
    followersCount
  });
});

const unfollowUser = asyncHandler(async (req, res, next) => {
  const targetId = req.params.id;
  const followerId = req.user._id;

  if (targetId === followerId.toString()) {
    return next(new AppError('You cannot unfollow yourself.', 400));
  }

  const targetUser = await User.findById(targetId).select('_id').lean();
  if (!targetUser) {
    return next(new AppError('User not found.', 404));
  }

  await Follower.deleteOne({ followerId, followingId: targetId });
  const followersCount = await Follower.countDocuments({ followingId: targetId });

  return res.status(200).json({
    success: true,
    message: 'User unfollowed successfully.',
    isFollowing: false,
    followersCount
  });
});

module.exports = {
  searchUsers,
  getSuggestedUsers,
  getUserByUsername,
  updateProfile,
  getFollowers,
  getFollowing,
  followUser,
  unfollowUser
};

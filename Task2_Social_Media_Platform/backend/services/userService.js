const mongoose = require('mongoose');
const Post = require('../models/Post');
const Follower = require('../models/Follower');

async function buildUserProfile(userDoc, viewerId = null) {
  const user = typeof userDoc.toObject === 'function' ? userDoc.toObject() : { ...userDoc };
  const userObjId = new mongoose.Types.ObjectId(user._id);
  const viewerObjId = viewerId ? new mongoose.Types.ObjectId(viewerId) : null;

  const [postsCount, followersCount, followingCount, followRelation] = await Promise.all([
    Post.countDocuments({ authorId: userObjId }),
    Follower.countDocuments({ followingId: userObjId }),
    Follower.countDocuments({ followerId: userObjId }),
    viewerObjId && !viewerObjId.equals(userObjId)
      ? Follower.exists({ followerId: viewerObjId, followingId: userObjId })
      : Promise.resolve(null)
  ]);

  return {
    ...user,
    _id: user._id.toString(),
    postsCount,
    followersCount,
    followingCount,
    isFollowing: Boolean(followRelation),
    isOwnProfile: Boolean(viewerObjId && viewerObjId.equals(userObjId))
  };
}

async function attachFollowState(users, viewerId = null) {
  if (!users || users.length === 0) {
    return [];
  }
  const viewerObjId = viewerId ? new mongoose.Types.ObjectId(viewerId) : null;
  const targetIds = users.map((u) => new mongoose.Types.ObjectId(u._id));

  const [followingDocs, followerCounts] = await Promise.all([
    viewerObjId
      ? Follower.find({ followerId: viewerObjId, followingId: { $in: targetIds } })
          .select('followingId')
          .lean()
      : Promise.resolve([]),
    Follower.aggregate([
      { $match: { followingId: { $in: targetIds } } },
      { $group: { _id: '$followingId', count: { $sum: 1 } } }
    ])
  ]);

  const followingSet = new Set(followingDocs.map((f) => f.followingId.toString()));
  const countMap = new Map(followerCounts.map((c) => [c._id.toString(), c.count]));

  return users.map((userDoc) => {
    const user = typeof userDoc.toObject === 'function' ? userDoc.toObject() : { ...userDoc };
    const idStr = user._id.toString();
    return {
      _id: idStr,
      fullName: user.fullName,
      username: user.username,
      bio: user.bio || '',
      profilePicture: user.profilePicture || '',
      followersCount: countMap.get(idStr) || 0,
      isFollowing: followingSet.has(idStr),
      isOwnProfile: Boolean(viewerObjId && viewerObjId.toString() === idStr)
    };
  });
}

module.exports = {
  buildUserProfile,
  attachFollowState
};

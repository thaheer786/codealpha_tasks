const mongoose = require('mongoose');
const Like = require('../models/Like');
const Comment = require('../models/Comment');
const Bookmark = require('../models/Bookmark');

async function hydratePosts(posts, viewerId = null) {
  if (!posts || posts.length === 0) {
    return [];
  }

  const plainPosts = posts.map((post) => (typeof post.toObject === 'function' ? post.toObject() : { ...post }));
  const postIds = plainPosts.map((p) => new mongoose.Types.ObjectId(p._id));
  const viewerObjId = viewerId ? new mongoose.Types.ObjectId(viewerId) : null;

  const [likeCounts, commentCounts, viewerLikes, viewerBookmarks] = await Promise.all([
    Like.aggregate([
      { $match: { postId: { $in: postIds } } },
      { $group: { _id: '$postId', count: { $sum: 1 } } }
    ]),
    Comment.aggregate([
      { $match: { postId: { $in: postIds } } },
      { $group: { _id: '$postId', count: { $sum: 1 } } }
    ]),
    viewerObjId
      ? Like.find({ postId: { $in: postIds }, userId: viewerObjId }).select('postId').lean()
      : Promise.resolve([]),
    viewerObjId
      ? Bookmark.find({ postId: { $in: postIds }, userId: viewerObjId }).select('postId').lean()
      : Promise.resolve([])
  ]);

  const likeCountMap = new Map(likeCounts.map((item) => [item._id.toString(), item.count]));
  const commentCountMap = new Map(commentCounts.map((item) => [item._id.toString(), item.count]));
  const likedSet = new Set(viewerLikes.map((item) => item.postId.toString()));
  const bookmarkedSet = new Set(viewerBookmarks.map((item) => item.postId.toString()));

  return plainPosts.map((post) => {
    const idStr = post._id.toString();
    const authorDoc = post.authorId && typeof post.authorId === 'object' ? post.authorId : null;
    const authorIdStr = authorDoc ? authorDoc._id.toString() : String(post.authorId);

    return {
      _id: idStr,
      content: post.content || '',
      image: post.image || '',
      hashtags: post.hashtags || [],
      createdAt: post.createdAt,
      updatedAt: post.updatedAt,
      authorId: authorIdStr,
      author: authorDoc
        ? {
            _id: authorDoc._id.toString(),
            fullName: authorDoc.fullName,
            username: authorDoc.username,
            profilePicture: authorDoc.profilePicture || ''
          }
        : null,
      likesCount: likeCountMap.get(idStr) || 0,
      commentsCount: commentCountMap.get(idStr) || 0,
      isLiked: likedSet.has(idStr),
      isBookmarked: bookmarkedSet.has(idStr),
      isOwner: Boolean(viewerObjId && authorIdStr === viewerObjId.toString())
    };
  });
}

module.exports = {
  hydratePosts
};

const Notification = require('../models/Notification');

async function createNotification({ recipientId, senderId, type, postId = null }) {
  if (!recipientId || !senderId) {
    return null;
  }
  if (recipientId.toString() === senderId.toString()) {
    return null;
  }

  // Avoid duplicate unread like/follow notifications if toggled repeatedly
  if (type === 'like' || type === 'follow') {
    const existing = await Notification.findOne({
      recipientId,
      senderId,
      type,
      postId: postId || null,
      isRead: false
    });
    if (existing) {
      return existing;
    }
  }

  return Notification.create({
    recipientId,
    senderId,
    type,
    postId: postId || null
  });
}

module.exports = {
  createNotification
};

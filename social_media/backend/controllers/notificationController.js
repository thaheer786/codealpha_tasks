const Notification = require('../models/Notification');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const getNotifications = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 50);
  const skip = (page - 1) * limit;

  const filter = { recipientId: req.user._id };

  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('senderId', 'fullName username profilePicture')
      .populate('postId', 'content image')
      .lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ recipientId: req.user._id, isRead: false })
  ]);

  const formatted = notifications
    .filter((n) => n.senderId)
    .map((n) => ({
      _id: n._id.toString(),
      type: n.type,
      isRead: n.isRead,
      createdAt: n.createdAt,
      sender: {
        _id: n.senderId._id.toString(),
        fullName: n.senderId.fullName,
        username: n.senderId.username,
        profilePicture: n.senderId.profilePicture || ''
      },
      post: n.postId
        ? {
            _id: n.postId._id.toString(),
            content: n.postId.content || '',
            image: n.postId.image || ''
          }
        : null
    }));

  return res.status(200).json({
    success: true,
    notifications: formatted,
    unreadCount,
    pagination: {
      page,
      limit,
      total,
      hasMore: skip + notifications.length < total
    }
  });
});

const markAllAsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    { recipientId: req.user._id, isRead: false },
    { $set: { isRead: true } }
  );

  return res.status(200).json({
    success: true,
    message: 'All notifications marked as read.',
    unreadCount: 0
  });
});

const markAsRead = asyncHandler(async (req, res, next) => {
  const notification = await Notification.findById(req.params.id);
  if (!notification) {
    return next(new AppError('Notification not found.', 404));
  }

  if (notification.recipientId.toString() !== req.user._id.toString()) {
    return next(new AppError('You are not authorized to update this notification.', 403));
  }

  if (!notification.isRead) {
    notification.isRead = true;
    await notification.save();
  }

  const unreadCount = await Notification.countDocuments({
    recipientId: req.user._id,
    isRead: false
  });

  return res.status(200).json({
    success: true,
    message: 'Notification marked as read.',
    unreadCount
  });
});

module.exports = {
  getNotifications,
  markAllAsRead,
  markAsRead
};

const { Notification } = require('../models');
const apiResponse = require('../utils/apiResponse');

async function list(req, res, next) {
  try {
    const where = { userId: req.user.id };
    if (req.query.isRead !== undefined) where.isRead = req.query.isRead === 'true';

    const notifications = await Notification.findAll({
      where,
      order: [['createdAt', 'DESC']],
      limit: 50,
    });
    const unreadCount = await Notification.count({ where: { userId: req.user.id, isRead: false } });
    return apiResponse.success(res, { unreadCount, notifications });
  } catch (err) {
    return next(err);
  }
}

async function markRead(req, res, next) {
  try {
    const notif = await Notification.findOne({ where: { id: req.params.id, userId: req.user.id } });
    if (!notif) return apiResponse.error(res, 'Notification not found', 404, 'NOT_FOUND');
    await notif.update({ isRead: true, readAt: new Date() });
    return apiResponse.success(res, notif, 'Marked as read');
  } catch (err) {
    return next(err);
  }
}

async function markAllRead(req, res, next) {
  try {
    const [updated] = await Notification.update(
      { isRead: true, readAt: new Date() },
      { where: { userId: req.user.id, isRead: false } }
    );
    return apiResponse.success(res, { updated }, 'All notifications marked as read');
  } catch (err) {
    return next(err);
  }
}

module.exports = { list, markRead, markAllRead };

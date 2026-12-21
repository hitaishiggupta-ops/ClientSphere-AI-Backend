const { Notification } = require('../models');
const logger = require('../utils/logger');

let socketEmitter = null;

function registerSocketEmitter(fn) {
  socketEmitter = fn;
}

async function createNotification({
  userId,
  type = 'system',
  title,
  message,
  entityType = null,
  entityId = null,
}) {
  if (!userId) return null;
  try {
    const notification = await Notification.create({
      userId,
      type,
      title,
      message,
      entityType,
      entityId,
    });

    if (typeof socketEmitter === 'function') {
      socketEmitter(userId, 'notification:new', notification.toJSON());
    }

    return notification;
  } catch (err) {
    logger.error('Failed to create notification', { userId, type, error: err.message });
    return null;
  }
}

module.exports = {
  registerSocketEmitter,
  createNotification,
};

const { Server } = require('socket.io');
const env = require('../config/env');
const logger = require('../utils/logger');
const { verifyAccessToken } = require('../middleware/auth');
const { User } = require('../models');
const { registerSocketEmitter } = require('../services/notification.service');

let ioInstance = null;

function initSocket(httpServer) {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: env.corsOrigins.includes('*') ? true : env.corsOrigins,
      credentials: true,
    },
  });

  ioInstance.use(async (socket, next) => {
    try {
      const rawToken =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization || '').replace(/^Bearer\s+/i, '');

      if (!rawToken) {
        return next(new Error('Authentication token required'));
      }

      const payload = verifyAccessToken(rawToken);
      const user = await User.findByPk(payload.sub);
      if (!user || !user.isActive || Number(payload.tokenVersion ?? 0) !== Number(user.tokenVersion ?? 0)) {
        return next(new Error('Invalid or revoked token'));
      }

      socket.user = {
        id: user.id,
        email: user.email,
        role: user.role,
        clientId: user.clientId || null,
      };
      return next();
    } catch {
      return next(new Error('Unauthorized socket connection'));
    }
  });

  ioInstance.on('connection', (socket) => {
    const privateRoom = `user:${socket.user.id}`;
    socket.join(privateRoom);
    logger.debug('Socket connected', { socketId: socket.id, room: privateRoom });

    socket.emit('connected', {
      userId: socket.user.id,
      role: socket.user.role,
      room: privateRoom,
    });

    socket.on('disconnect', () => {
      logger.debug('Socket disconnected', { socketId: socket.id });
    });
  });

  registerSocketEmitter((userId, _event, payload) => {
    if (ioInstance && userId) {
      ioInstance.to(`user:${userId}`).emit('notification', payload);
    }
  });

  return ioInstance;
}

function getIO() {
  return ioInstance;
}

function emitNotification(userId, payload) {
  if (ioInstance && userId) {
    ioInstance.to(`user:${userId}`).emit('notification', payload);
  }
}

module.exports = {
  initSocket,
  getIO,
  emitNotification,
};

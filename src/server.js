const http = require('http');
const env = require('./config/env');
const logger = require('./utils/logger');
const { sequelize } = require('./models');
const createApp = require('./app');
const { initSocket } = require('./sockets');
const { startJobs, stopJobs } = require('./jobs');

async function startServer() {
  try {
    if (env.isProd && (!process.env.JWT_SECRET || !process.env.JWT_REFRESH_SECRET)) {
      throw new Error('JWT_SECRET and JWT_REFRESH_SECRET must be set in production');
    }

    await sequelize.authenticate();
    logger.info(`Database connected (${env.db.dialect})`);

    const app = createApp();
    const server = http.createServer(app);

    initSocket(server);
    logger.info('Socket.IO initialized');

    startJobs();

    server.listen(env.port, () => {
      logger.info(`${env.appName} listening on ${env.appUrl}`);
      logger.info(`Swagger docs at ${env.appUrl}/api/docs`);
    });

    const shutdown = async (signal) => {
      logger.info(`Received ${signal}, shutting down...`);
      stopJobs();
      server.close(async () => {
        await sequelize.close();
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

    return server;
  } catch (err) {
    logger.error('Server failed to start', { error: err.message, stack: err.stack });
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = { startServer };

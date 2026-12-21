const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const toInt = (val, fallback) => {
  const parsed = parseInt(val, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
};

const toBool = (val, fallback = false) => {
  if (val === undefined || val === null || val === '') return fallback;
  return String(val).toLowerCase() === 'true' || val === '1';
};

const nodeEnv = process.env.NODE_ENV || 'development';

module.exports = {
  nodeEnv,
  isTest: nodeEnv === 'test',
  isProd: nodeEnv === 'production',
  port: toInt(process.env.PORT, 5000),
  apiPrefix: process.env.API_PREFIX || '/api/v1',
  appName: process.env.APP_NAME || 'ClientSphere AI',
  appUrl: process.env.APP_URL || 'http://localhost:5000',
  corsOrigins: (process.env.CORS_ORIGIN || 'http://localhost:3000,http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),

  db: {
    dialect: nodeEnv === 'test' ? 'sqlite' : process.env.DB_DIALECT || 'sqlite',
    storage:
      nodeEnv === 'test'
        ? ':memory:'
        : path.resolve(process.cwd(), process.env.DB_STORAGE || './data/clientsphere.sqlite'),
    host: process.env.DB_HOST || 'localhost',
    port: toInt(process.env.DB_PORT, 3306),
    name: process.env.DB_NAME || 'clientsphere_ai',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    logging: toBool(process.env.DB_LOGGING, false),
  },

  jwt: {
    secret: process.env.JWT_SECRET || 'dev-only-jwt-secret-change-in-production',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'dev-only-refresh-secret-change-in-production',
    expiresIn: process.env.JWT_EXPIRES_IN || '15m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  },

  uploads: {
    dir: path.resolve(process.cwd(), process.env.UPLOAD_DIR || './uploads'),
    maxFileSizeBytes: toInt(process.env.MAX_FILE_SIZE_MB, 10) * 1024 * 1024,
  },

  logs: {
    level: process.env.LOG_LEVEL || (nodeEnv === 'test' ? 'silent' : 'info'),
    dir: path.resolve(process.cwd(), process.env.LOG_DIR || './logs'),
  },

  cron: {
    enabled: nodeEnv === 'test' ? false : toBool(process.env.CRON_ENABLED, true),
    timezone: process.env.CRON_TIMEZONE || 'UTC',
  },

  email: {
    host: process.env.SMTP_HOST || '',
    port: toInt(process.env.SMTP_PORT, 587),
    secure: toBool(process.env.SMTP_SECURE, false),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.EMAIL_FROM || 'ClientSphere AI <no-reply@clientsphere.in>',
  },

  gemini: {
    apiKey: process.env.GEMINI_API_KEY || '',
    model: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
  },
};

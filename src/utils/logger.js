const fs = require('fs');
const path = require('path');
const winston = require('winston');
const env = require('../config/env');

if (!env.isTest && !fs.existsSync(env.logs.dir)) {
  fs.mkdirSync(env.logs.dir, { recursive: true });
}

const transports = [];

if (env.isTest) {
  transports.push(new winston.transports.Console({ silent: true }));
} else {
  transports.push(
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.timestamp({ format: 'HH:mm:ss' }),
        winston.format.printf(({ timestamp, level, message, ...meta }) => {
          const extra = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
          return `[${timestamp}] ${level}: ${message}${extra}`;
        })
      ),
    }),
    new winston.transports.File({
      filename: path.join(env.logs.dir, 'error.log'),
      level: 'error',
      maxsize: 5 * 1024 * 1024,
      maxFiles: 3,
    }),
    new winston.transports.File({
      filename: path.join(env.logs.dir, 'combined.log'),
      maxsize: 5 * 1024 * 1024,
      maxFiles: 3,
    })
  );
}

const logger = winston.createLogger({
  level: env.logs.level,
  format: winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  transports,
  exitOnError: false,
});

module.exports = logger;

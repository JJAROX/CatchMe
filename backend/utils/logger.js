const fs = require('fs');
const path = require('path');
const { createLogger, format, transports } = require('winston');

const isTest = process.env.NODE_ENV === 'test';
const logsDir = path.join(__dirname, '..', 'logs');

if (!isTest && !fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

const loggerTransports = [];

if (!isTest) {
  loggerTransports.push(
    new transports.Console({
      format: format.combine(
        format.colorize(),
        format.timestamp({ format: 'HH:mm:ss' }),
        format.printf(({ timestamp, level, message, ...meta }) => {
          const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
          return `[${timestamp}] ${level}: ${message}${metaStr}`;
        })
      ),
    }),
    new transports.File({
      filename: path.join(logsDir, 'error.log'),
      level: 'error',
    }),
    new transports.File({
      filename: path.join(logsDir, 'combined.log'),
    })
  );
}

const logger = createLogger({
  level: process.env.LOG_LEVEL || 'info',
  silent: isTest,
  defaultMeta: { service: 'catchme-api' },
  format: format.combine(
    format.timestamp(),
    format.errors({ stack: true }),
    format.json()
  ),
  transports: loggerTransports,
});

module.exports = logger;
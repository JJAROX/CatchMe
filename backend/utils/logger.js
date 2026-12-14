const fs = require('fs');
const path = require('path');
const winston = require('winston');

const levels = {
  error: 0,
  warn: 1,
  info: 2,
  http: 3,
  debug: 4,
};

const colors = {
  error: 'red',
  warn: 'yellow',
  info: 'green',
  http: 'cyan',
  debug: 'magenta',
};

winston.addColors(colors);

const logsDir = path.join(__dirname, '..', 'logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

const isProduction = process.env.NODE_ENV === 'production';
const isTest = process.env.NODE_ENV === 'test';
const silenceTransports = isTest && process.env.ENABLE_TEST_LOGS !== 'true';

const jsonFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DDTHH:mm:ss.SSSZ' }),
  winston.format.errors({ stack: true }),
  winston.format.json()
);

const devConsoleFormat = winston.format.combine(
  winston.format.colorize({ all: true }),
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
  winston.format.errors({ stack: true }),
  winston.format.printf(({ timestamp, level, message, stack, service, ...meta }) => {
    const cleanMeta = { ...meta };
    if (service) {
      delete cleanMeta.service;
    }
    const metaString = Object.keys(cleanMeta).length > 0 ? ` ${JSON.stringify(cleanMeta)}` : '';
    const stackString = stack ? `\n${stack}` : '';
    return `[${timestamp}] ${level}: ${message}${metaString}${stackString}`;
  })
);

const logger = winston.createLogger({
  levels,
  level: process.env.LOG_LEVEL || (isProduction ? 'http' : 'debug'),
  defaultMeta: { service: 'catchme-api' },
  transports: [
    new winston.transports.File({
      filename: path.join(logsDir, 'error.log'),
      level: 'error',
      format: jsonFormat,
      silent: silenceTransports,
    }),
    new winston.transports.File({
      filename: path.join(logsDir, 'combined.log'),
      format: jsonFormat,
      silent: silenceTransports,
    }),
    new winston.transports.Console({
      format: isProduction ? jsonFormat : devConsoleFormat,
      silent: silenceTransports,
    }),
  ],
});

module.exports = logger;

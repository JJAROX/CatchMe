const fs = require('fs');
const path = require('path');
const { createLogger, format, transports } = require('winston');

const isTest = process.env.NODE_ENV === 'test';
const logsDir = path.join(__dirname, '..', 'logs');

const SENSITIVE_KEYS = new Set([
  'password',
  'current_password',
  'new_password',
  'password_hash',
  'token',
  'access_token',
  'refresh_token',
  'authorization',
  'secret',
  'client_secret',
  'jwt',
  'api_key',
  'cookie',
  'set-cookie',
]);

function sanitizeLogData(value, seen = new WeakSet()) {
  if (typeof value === 'string') {
    return value.replace(/(Bearer\s+)[A-Za-z0-9\-._~+/]+=*/gi, '$1[REDACTED]');
  }

  if (!value || typeof value !== 'object') {
    return value;
  }

  if (seen.has(value)) {
    return '[Circular]';
  }
  seen.add(value);

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeLogData(item, seen));
  }

  const sanitized = {};
  for (const [key, val] of Object.entries(value)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      sanitized[key] = '[REDACTED]';
    } else {
      sanitized[key] = sanitizeLogData(val, seen);
    }
  }
  return sanitized;
}

const maskSensitiveFormat = format((info) => {
  for (const key of Object.keys(info)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      info[key] = '[REDACTED]';
    } else if (key !== 'level' && key !== 'timestamp') {
      info[key] = sanitizeLogData(info[key]);
    }
  }
  return info;
});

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
    maskSensitiveFormat(),
    format.json()
  ),
  transports: loggerTransports,
});

logger.sanitizeLogData = sanitizeLogData;

module.exports = logger;
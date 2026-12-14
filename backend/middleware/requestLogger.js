const crypto = require('crypto');
const logger = require('../utils/logger');

const SENSITIVE_KEYS = new Set([
  'password',
  'current_password',
  'new_password',
  'password_hash',
  'authorization',
  'token',
  'access_token',
  'refresh_token',
  'secret',
  'cookie',
  'set-cookie',
]);

function maskSensitiveData(value, depth = 0) {
  if (value === null || value === undefined || depth > 5) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => maskSensitiveData(item, depth + 1));
  }

  if (typeof value === 'object') {
    const sanitized = {};
    for (const [key, val] of Object.entries(value)) {
      if (SENSITIVE_KEYS.has(key.toLowerCase())) {
        sanitized[key] = '[REDACTED]';
      } else {
        sanitized[key] = maskSensitiveData(val, depth + 1);
      }
    }
    return sanitized;
  }

  return value;
}

function requestLogger(req, res, next) {
  const incomingId = req.headers['x-request-id'];
  const requestId =
    typeof incomingId === 'string' && incomingId.trim().length > 0 && incomingId.length <= 128
      ? incomingId.trim()
      : crypto.randomUUID();

  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);

  const startTime = process.hrtime.bigint();

  res.on('finish', () => {
    const durationNs = process.hrtime.bigint() - startTime;
    const durationMs = Number((Number(durationNs) / 1e6).toFixed(2));
    const url = req.originalUrl || req.url;

    const meta = {
      requestId,
      method: req.method,
      url,
      statusCode: res.statusCode,
      durationMs,
      ip: req.ip || (req.socket && req.socket.remoteAddress) || null,
      userAgent: req.headers['user-agent'] || null,
    };

    if (req.headers.authorization) {
      meta.headers = maskSensitiveData({ authorization: req.headers.authorization });
    }

    if (req.body && typeof req.body === 'object' && Object.keys(req.body).length > 0) {
      meta.body = maskSensitiveData(req.body);
    }

    logger.http(`${req.method} ${url} ${res.statusCode} - ${durationMs}ms`, meta);
  });

  next();
}

requestLogger.maskSensitiveData = maskSensitiveData;

module.exports = requestLogger;

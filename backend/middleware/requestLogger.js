const crypto = require('crypto');
const logger = require('../utils/logger');

module.exports = function requestLogger(req, res, next) {
  const requestId = req.headers['x-request-id'] || crypto.randomUUID();
  req.id = requestId;
  res.setHeader('X-Request-Id', requestId);

  const start = Date.now();

  res.on('finish', () => {
    const durationMs = Date.now() - start;
    const logPayload = {
      requestId,
      method: req.method,
      path: req.originalUrl,
      statusCode: res.statusCode,
      durationMs,
      userId: req.user?.userId || null,
      ip: req.ip,
    };

    if (res.statusCode >= 500) {
      logger.error('HTTP Request Error', logPayload);
    } else if (res.statusCode >= 400) {
      logger.warn('HTTP Client Warning', logPayload);
    } else {
      logger.info('HTTP Request', logPayload);
    }
  });

  next();
};
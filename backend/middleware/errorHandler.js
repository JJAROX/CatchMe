const logger = require('../utils/logger');
const { sendAlert } = require('../utils/alerter');

class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
  }
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  // Błąd parsowania JSON w body
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Nieprawidłowy format JSON w treści żądania.' });
  }

  // Błędy z PostgreSQL
  if (err && err.code === '22P02') {
    return res.status(400).json({ error: 'Nieprawidłowy format przekazanego identyfikatora.' });
  }
  if (err && err.code === '23505') {
    return res.status(409).json({ error: 'Zasób o podanych danych już istnieje.' });
  }

  const statusCode = err?.statusCode || 500;
  const isServerError = statusCode >= 500;

  logger.error(err?.message || 'Nieobsłużony wyjątek serwera', {
    requestId: req.id,
    method: req.method,
    path: req.originalUrl,
    statusCode,
    stack: err?.stack,
  });

  if (isServerError) {
    sendAlert({
      severity: 'CRITICAL',
      title: `Nieobsłużony błąd 500 na ${req.method} ${req.originalUrl}`,
      details: {
        requestId: req.id,
        message: err?.message,
        code: err?.code || 'UNKNOWN',
      },
    });
  }

  return res.status(statusCode).json({
    error: isServerError ? 'Wewnętrzny błąd serwera. Zdarzenie zostało zarejestrowane.' : err.message,
    request_id: req.id,
  });
}

module.exports = { AppError, errorHandler };
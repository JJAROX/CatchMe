const AppError = require('../utils/AppError');
const logger = require('../utils/logger');

const DB_ERROR_MAP = {
  '23505': {
    statusCode: 409,
    code: 'DB_DUPLICATE_ENTRY',
    message: 'Rekord o podanych danych już istnieje.',
  },
  '22P02': {
    statusCode: 400,
    code: 'DB_INVALID_INPUT',
    message: 'Nieprawidłowy format parametru zapytania.',
  },
  '23503': {
    statusCode: 400,
    code: 'DB_FOREIGN_KEY_VIOLATION',
    message: 'Powiązany zasób nie istnieje.',
  },
  '23502': {
    statusCode: 400,
    code: 'DB_NOT_NULL_VIOLATION',
    message: 'Brak wymaganego pola w danych wejściowych.',
  },
  ECONNREFUSED: {
    statusCode: 503,
    code: 'DB_UNAVAILABLE',
    message: 'Baza danych jest tymczasowo niedostępna. Spróbuj ponownie później.',
  },
  '57P01': {
    statusCode: 503,
    code: 'DB_UNAVAILABLE',
    message: 'Połączenie z bazą danych zostało przerwane. Spróbuj ponownie później.',
  },
  '08006': {
    statusCode: 503,
    code: 'DB_UNAVAILABLE',
    message: 'Błąd komunikacji z bazą danych. Spróbuj ponownie później.',
  },
};

function normalizeError(err) {
  if (err instanceof AppError) {
    return err;
  }

  // Uszkodzony JSON z express.json() / body-parser
  if (
    err &&
    (err.type === 'entity.parse.failed' ||
      (err instanceof SyntaxError && err.status === 400 && 'body' in err))
  ) {
    return new AppError('Nieprawidłowy format JSON w treści żądania.', 400, 'INVALID_JSON');
  }

  // Błędy walidacji danych
  if (err && (err.name === 'ValidationError' || err.isValidationError)) {
    return new AppError(
      err.message || 'Błąd walidacji danych wejściowych.',
      400,
      'VALIDATION_ERROR'
    );
  }

  // Błędy JWT
  if (err && err.name === 'JsonWebTokenError') {
    return new AppError(
      'Sesja wygasła lub token jest nieprawidłowy.',
      401,
      'INVALID_TOKEN'
    );
  }

  if (err && err.name === 'TokenExpiredError') {
    return new AppError(
      'Token autoryzacyjny wygasł. Zaloguj się ponownie.',
      401,
      'TOKEN_EXPIRED'
    );
  }

  // Błędy PostgreSQL
  if (err && err.code && DB_ERROR_MAP[err.code]) {
    const mapped = DB_ERROR_MAP[err.code];
    return new AppError(mapped.message, mapped.statusCode, mapped.code);
  }

  // Nieoczekiwany błąd wewnętrzny (500)
  const unexpected = new AppError(
    (err && err.message) || 'Wystąpił nieoczekiwany błąd serwera.',
    500,
    'INTERNAL_ERROR'
  );
  unexpected.isOperational = false;
  return unexpected;
}

function notFoundHandler(req, res, next) {
  next(
    new AppError(
      `Endpoint ${req.method} ${req.originalUrl} nie istnieje.`,
      404,
      'ROUTE_NOT_FOUND'
    )
  );
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  const normalized = normalizeError(err);
  const isProduction = process.env.NODE_ENV === 'production';

  const logMeta = {
    requestId: req.requestId || null,
    method: req.method,
    url: req.originalUrl || req.url,
    statusCode: normalized.statusCode,
    code: normalized.code,
    isOperational: normalized.isOperational,
    originalErrorCode: err && err.code ? err.code : undefined,
    stack: err && err.stack ? err.stack : normalized.stack,
  };

  if (normalized.statusCode >= 500 || !normalized.isOperational) {
    logger.error(normalized.message, logMeta);
  } else {
    logger.warn(normalized.message, logMeta);
  }

  const responseBody = {
    status: normalized.status,
    code: normalized.code,
    error:
      isProduction && !normalized.isOperational
        ? 'Wystąpił nieoczekiwany błąd serwera.'
        : normalized.message,
  };

  if (req.requestId) {
    responseBody.requestId = req.requestId;
  }

  if (!isProduction && err && err.stack) {
    responseBody.stack = err.stack;
  }

  return res.status(normalized.statusCode).json(responseBody);
}

module.exports = {
  errorHandler,
  notFoundHandler,
  normalizeError,
};

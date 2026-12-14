require('dotenv').config({ quiet: true });
const { Pool } = require('pg');
const logger = require('../utils/logger');

const TRANSIENT_DB_ERRORS = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  '57P01',
  '57P02',
  '57P03',
  '08001',
  '08003',
  '08006',
]);

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT || 5432,
  connectionTimeoutMillis: Number(process.env.DB_CONNECTION_TIMEOUT_MS) || 5000,
  idleTimeoutMillis: Number(process.env.DB_IDLE_TIMEOUT_MS) || 30000,
});

pool.on('error', (err) => {
  logger.error('Nieoczekiwany błąd nieaktywnego klienta w puli PostgreSQL', {
    code: err.code,
    message: err.message,
    stack: err.stack,
  });
});

function delay(ms) {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    if (typeof timer.unref === 'function') {
      timer.unref();
    }
  });
}

async function connectWithRetry({ maxRetries = 5, baseDelayMs = 1000 } = {}) {
  for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
    try {
      await pool.query('SELECT NOW()');
      logger.info('Połączono z bazą PostgreSQL.', { attempt });
      return true;
    } catch (err) {
      const waitMs = baseDelayMs * Math.pow(2, attempt - 1);
      if (attempt < maxRetries) {
        logger.warn('Nieudana próba połączenia z PostgreSQL. Ponawianie z backoffem...', {
          attempt,
          maxRetries,
          nextRetryInMs: waitMs,
          code: err.code,
          error: err.message,
        });
        await delay(waitMs);
      } else {
        logger.error('Nie udało się połączyć z bazą PostgreSQL po maksymalnej liczbie prób.', {
          attempts: maxRetries,
          code: err.code,
          error: err.message,
          stack: err.stack,
        });
      }
    }
  }
  return false;
}

async function queryWithRetry(text, params = [], { maxRetries = 3, baseDelayMs = 200 } = {}) {
  for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
    try {
      return await pool.query(text, params);
    } catch (err) {
      const isTransient = err && err.code && TRANSIENT_DB_ERRORS.has(err.code);
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }

      const waitMs = baseDelayMs * Math.pow(2, attempt - 1);
      logger.warn('Przejściowy błąd zapytania SQL. Ponawianie zapytania...', {
        attempt,
        maxRetries,
        nextRetryInMs: waitMs,
        code: err.code,
        error: err.message,
      });
      await delay(waitMs);
    }
  }
}

pool.connectWithRetry = connectWithRetry;
pool.queryWithRetry = queryWithRetry;

if (process.env.NODE_ENV !== 'test') {
  connectWithRetry();
}

module.exports = pool;

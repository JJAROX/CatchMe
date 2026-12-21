const logger = require('./logger');

const TRANSIENT_PG_CODES = new Set([
  'ECONNREFUSED',
  'ETIMEDOUT',
  'ECONNRESET',
  '57P01', // admin_shutdown
  '57P03', // cannot_connect_now
  '08006', // connection_failure
  '08001', // sqlclient_unable_to_establish_sqlconnection
]);

function isTransientError(err) {
  return Boolean(err && (TRANSIENT_PG_CODES.has(err.code) || err.message?.includes('Connection terminated')));
}

async function withRetry(operation, { retries = 3, baseDelayMs = 150, label = 'db_operation' } = {}) {
  let attempt = 0;

  while (true) {
    try {
      return await operation();
    } catch (err) {
      attempt += 1;
      if (attempt > retries || !isTransientError(err)) {
        throw err;
      }

      const delay = baseDelayMs * Math.pow(2, attempt - 1);
      logger.warn(`Przejściowy błąd (${label}) — ponawiam próbę ${attempt}/${retries} za ${delay}ms`, {
        code: err.code,
        error: err.message,
      });

      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

module.exports = { withRetry, isTransientError };
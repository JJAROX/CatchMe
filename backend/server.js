const app = require('./app');
const pool = require('./config/db');
const logger = require('./utils/logger');

const PORT = process.env.PORT || 3000;
const SHUTDOWN_TIMEOUT_MS = Number(process.env.SHUTDOWN_TIMEOUT_MS) || 10000;

let server = null;
let isShuttingDown = false;

async function gracefulShutdown(signal, exitCode = 0) {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;

  logger.info('Rozpoczynanie bezpiecznego zamykania serwera (Graceful Shutdown).', {
    signal,
    exitCode,
  });

  const forceExitTimer = setTimeout(() => {
    logger.error('Przekroczono limit czasu Graceful Shutdown. Wymuszanie zamknięcia procesu.', {
      timeoutMs: SHUTDOWN_TIMEOUT_MS,
    });
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);

  if (typeof forceExitTimer.unref === 'function') {
    forceExitTimer.unref();
  }

  try {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((err) => {
          if (err) {
            return reject(err);
          }
          logger.info('Zamknięto serwer HTTP (przestano przyjmować nowe połączenia).');
          return resolve();
        });
      });
    }

    if (pool && typeof pool.end === 'function') {
      await pool.end();
      logger.info('Bezpiecznie zamknięto pulę połączeń PostgreSQL.');
    }

    clearTimeout(forceExitTimer);
    logger.info('Zamykanie serwera zakończone pomyślnie.', { signal });
    process.exit(exitCode);
  } catch (err) {
    clearTimeout(forceExitTimer);
    logger.error('Błąd podczas bezpiecznego zamykania serwera.', {
      signal,
      error: err.message,
      stack: err.stack,
    });
    process.exit(1);
  }
}

if (require.main === module) {
  process.on('uncaughtException', (err) => {
    logger.error('Nieobsłużony wyjątek synchroniczny (uncaughtException). Zamykanie procesu.', {
      name: err.name,
      error: err.message,
      stack: err.stack,
    });
    process.exit(1);
  });

  process.on('unhandledRejection', (reason) => {
    const err = reason instanceof Error ? reason : new Error(String(reason));
    logger.error('Nieobsłużone odrzucenie obietnicy (unhandledRejection).', {
      name: err.name,
      error: err.message,
      stack: err.stack,
    });
    gracefulShutdown('unhandledRejection', 1);
  });

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM', 0));
  process.on('SIGINT', () => gracefulShutdown('SIGINT', 0));

  server = app.listen(PORT, () => {
    logger.info('Serwer CatchMe API uruchomiony.', {
      port: Number(PORT),
      env: process.env.NODE_ENV || 'development',
      url: `http://localhost:${PORT}`,
    });
  });
}

app.gracefulShutdown = gracefulShutdown;

module.exports = app;

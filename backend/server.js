const app = require('./app');
const pool = require('./config/db');
const logger = require('./utils/logger');
const { sendAlert } = require('./utils/alerter');

const PORT = process.env.PORT || 3000;

if (require.main === module) {
  const server = app.listen(PORT, () => {
    logger.info(`Serwer CatchMe API działa na http://localhost:${PORT}`);
  });

  async function gracefulShutdown(signal, error = null) {
    logger.warn(`Rozpoczynanie bezpiecznego zamykania serwera (${signal})...`);

    if (error) {
      await sendAlert({
        severity: 'CRITICAL',
        title: `Krytyczny błąd procesu Node.js (${signal})`,
        details: { message: error.message, stack: error.stack },
      });
    }

    server.close(async () => {
      try {
        await pool.end();
        logger.info('Pula połączeń PostgreSQL została zamknięta.');
      } catch (dbErr) {
        logger.error('Błąd przy zamykaniu puli PostgreSQL', { error: dbErr.message });
      }
      process.exit(error ? 1 : 0);
    });

    // Awaryjne zamknięcie, jeśli połączenia wiszą ponad 10s
    setTimeout(() => {
      logger.error('Wymuszone zamknięcie serwera po upływie timeoutu.');
      process.exit(1);
    }, 10000).unref();
  }

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));

  process.on('unhandledRejection', (reason) => {
    const err = reason instanceof Error ? reason : new Error(String(reason));
    logger.error('Nieobsłużony Promise (unhandledRejection)', { error: err.message, stack: err.stack });
    sendAlert({
      severity: 'CRITICAL',
      title: 'Nieobsłużony Promise (unhandledRejection)',
      details: { message: err.message },
    });
  });

  process.on('uncaughtException', (err) => {
    logger.error('Krytyczny nieobsłużony wyjątek (uncaughtException)', { error: err.message, stack: err.stack });
    gracefulShutdown('uncaughtException', err);
  });
}

module.exports = app;
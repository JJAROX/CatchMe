require('dotenv').config({ quiet: true });
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');

const pool = require('./config/db');
const authMiddleware = require('./middleware/authMiddleware');
const requestLogger = require('./middleware/requestLogger');
const { errorHandler } = require('./middleware/errorHandler');
const { metricsMiddleware, metricsHandler } = require('./utils/metrics');
const { sendAlert } = require('./utils/alerter');
const { withRetry } = require('./utils/retry');

const authController = require('./controllers/authController');
const groupsController = require('./controllers/groupsController');
const meetingsController = require('./controllers/meetingsController');
const friendsController = require('./controllers/friendsController');

const app = express();
const isTest = process.env.NODE_ENV === 'test';

const oauthController = require('./controllers/oauthController');

// Bezpieczeństwo nagłówków HTTP i limit wielkości JSON
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '100kb' }));

// Obserwowalność: strukturalne logi i metryki Prometheus
app.use(requestLogger);
app.use(metricsMiddleware);

// Ochrona brute-force na endpointach logowania/rejestracji
const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minut
  max: 20, // maks. 20 prób z jednego IP
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => isTest,
  handler: (req, res) => {
    sendAlert({
      severity: 'WARNING',
      title: 'Przekroczony limit prób logowania (możliwy brute-force)',
      details: { ip: req.ip, path: req.originalUrl, requestId: req.id },
    });
    res.status(429).json({
      error: 'Zbyt wiele prób logowania. Spróbuj ponownie za 15 minut.',
    });
  },
});

// Liveness probe (szybki check zgodny z testami integracyjnymi i loadTest)
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

// Readiness / Deep Healthcheck (sprawdzenie PostgreSQL z mechanizmem retry + alert)
app.get('/api/health/detailed', async (req, res) => {
  const startedAt = Date.now();
  let dbStatus = 'up';
  let dbLatencyMs = null;

  try {
    await withRetry(() => pool.query('SELECT 1'), {
      retries: 2,
      baseDelayMs: 100,
      label: 'healthcheck_db',
    });
    dbLatencyMs = Date.now() - startedAt;
  } catch (err) {
    dbStatus = 'down';
    await sendAlert({
      severity: 'CRITICAL',
      title: 'Utrata połączenia z bazą danych PostgreSQL',
      details: { error: err.message, code: err.code },
    });
  }

  const memory = process.memoryUsage();
  const payload = {
    status: dbStatus === 'up' ? 'ok' : 'degraded',
    uptime_seconds: Math.round(process.uptime()),
    database: {
      status: dbStatus,
      latency_ms: dbLatencyMs,
    },
    memory_mb: {
      rss: Math.round(memory.rss / 1024 / 1024),
      heap_used: Math.round(memory.heapUsed / 1024 / 1024),
    },
    timestamp: new Date().toISOString(),
  };

  return res.status(dbStatus === 'up' ? 200 : 503).json(payload);
});

// Metryki w formacie Prometheus
app.get('/api/metrics', metricsHandler);

// Autoryzacja (publiczne + sprawdzenie sesji)
app.post('/api/auth/register', authRateLimiter, authController.register);
app.post('/api/auth/login', authRateLimiter, authController.login);
app.get('/api/auth/me', authMiddleware, authController.getMe);
app.post('/api/auth/change-password', authMiddleware, authController.changePassword);

// Zasoby chronione tokenem JWT
app.get('/api/groups', authMiddleware, groupsController.getAllGroups);
app.post('/api/groups', authMiddleware, groupsController.createGroup);
app.post('/api/groups/join', authMiddleware, groupsController.joinGroup);

app.get('/api/meetings', authMiddleware, meetingsController.getAllMeetings);
app.post('/api/meetings', authMiddleware, meetingsController.createMeetingVote);
app.post('/api/meetings/match-slots', authMiddleware, meetingsController.matchSlots);
app.post('/api/meetings/:id/vote', authMiddleware, meetingsController.voteForMeeting);
app.delete('/api/meetings/:id', authMiddleware, meetingsController.deleteMeeting);

// Znajomi
app.get('/api/friends', authMiddleware, friendsController.getFriends);
app.post('/api/friends/request', authMiddleware, friendsController.sendFriendRequest);
app.patch('/api/friends/:id', authMiddleware, friendsController.respondToFriendRequest);

// OAuth 2.0 (GitHub)
app.get('/api/auth/oauth/github', oauthController.githubStart);
app.get('/api/auth/oauth/github/callback', oauthController.githubCallback);

// Obsługa nieistniejących endpointów (404)
app.use((req, res) => {
  res.status(404).json({ error: `Endpoint ${req.method} ${req.originalUrl} nie istnieje.` });
});

// Globalny Error Handler (musi być na samym końcu)
app.use(errorHandler);

module.exports = app;
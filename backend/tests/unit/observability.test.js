jest.mock('../../config/db', () => ({
  query: jest.fn(),
}));

const request = require('supertest');
const pool = require('../../config/db');
const app = require('../../app');
const logger = require('../../utils/logger');
const { withRetry, isTransientError } = require('../../utils/retry');
const { AppError } = require('../../middleware/errorHandler');

describe('Observability, Error Recovery & OAuth 2.0', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Structured Logging — maskowanie danych wrażliwych', () => {
    test('maskuje wrażliwe pola (password, token, authorization, client_secret) rekurencyjnie', () => {
      const sanitized = logger.sanitizeLogData({
        email: 'jan@catchme.app',
        password: 'SuperSecretPassword123',
        nested: {
          access_token: 'gho_123456789',
          client_secret: 'secret_abc',
          authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig',
        },
        headerNote: 'Auth header: Bearer eyJhbGciOiJIUzI1NiJ9.abc.def',
      });

      expect(sanitized.email).toBe('jan@catchme.app');
      expect(sanitized.password).toBe('[REDACTED]');
      expect(sanitized.nested.access_token).toBe('[REDACTED]');
      expect(sanitized.nested.client_secret).toBe('[REDACTED]');
      expect(sanitized.nested.authorization).toBe('[REDACTED]');
      expect(sanitized.headerNote).toBe('Auth header: Bearer [REDACTED]');
    });
  });

  describe('Error Recovery — withRetry & AppError', () => {
    test('ponawia przejściowy błąd PostgreSQL (ECONNREFUSED) i zwraca wynik po odzyskaniu połączenia', async () => {
      const transientErr = Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' });
      const op = jest.fn()
        .mockRejectedValueOnce(transientErr)
        .mockResolvedValueOnce({ rows: [{ ok: 1 }] });

      const result = await withRetry(op, { retries: 2, baseDelayMs: 5, label: 'test_retry' });

      expect(result).toEqual({ rows: [{ ok: 1 }] });
      expect(op).toHaveBeenCalledTimes(2);
    });

    test('nie ponawia nieprzejściowego błędu walidacji', async () => {
      const nonTransientErr = Object.assign(new Error('invalid input'), { code: '22P02' });
      const op = jest.fn().mockRejectedValue(nonTransientErr);

      await expect(withRetry(op, { retries: 2, baseDelayMs: 5 })).rejects.toThrow('invalid input');
      expect(op).toHaveBeenCalledTimes(1);
      expect(isTransientError(nonTransientErr)).toBe(false);
    });

    test('AppError ustawia statusCode, code i isOperational', () => {
      const err = new AppError('Brak uprawnień', 403, 'FORBIDDEN');
      expect(err.statusCode).toBe(403);
      expect(err.code).toBe('FORBIDDEN');
      expect(err.isOperational).toBe(true);
    });
  });

  describe('Monitoring & Healthchecki (/api/health/detailed, /api/metrics, X-Request-Id)', () => {
    test('każde żądanie otrzymuje nagłówek X-Request-Id', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.headers['x-request-id']).toBeDefined();
    });

    test('GET /api/health/detailed zwraca 200 i status DB "up" gdy baza odpowiada', async () => {
      pool.query.mockResolvedValueOnce({ rows: [{ '?column?': 1 }] });

      const res = await request(app).get('/api/health/detailed');

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
      expect(res.body.database.status).toBe('up');
      expect(typeof res.body.uptime_seconds).toBe('number');
    });

    test('GET /api/health/detailed zwraca 503 i status "degraded" przy awarii DB', async () => {
      const dbErr = Object.assign(new Error('DB down'), { code: 'ECONNREFUSED' });
      pool.query.mockRejectedValue(dbErr);

      const res = await request(app).get('/api/health/detailed');

      expect(res.status).toBe(503);
      expect(res.body.status).toBe('degraded');
      expect(res.body.database.status).toBe('down');
    });

    test('GET /api/metrics zwraca metryki Prometheus', async () => {
      const res = await request(app).get('/api/metrics');

      expect(res.status).toBe(200);
      expect(res.text).toContain('catchme_http_requests_total');
      expect(res.text).toContain('catchme_http_request_duration_seconds');
    });
  });

  describe('OAuth 2.0 (GitHub) — ochrona CSRF state i konfiguracja', () => {
    test('GET /api/auth/oauth/github przekierowuje na GitHub Authorize z parametrem state', async () => {
      process.env.GITHUB_CLIENT_ID = 'test-client-id';
      process.env.GITHUB_CLIENT_SECRET = 'test-client-secret';

      const res = await request(app).get('/api/auth/oauth/github');

      expect(res.status).toBe(302);
      expect(res.headers.location).toContain('https://github.com/login/oauth/authorize');
      expect(res.headers.location).toContain('client_id=test-client-id');
      expect(res.headers.location).toContain('state=');
    });

    test('GET /api/auth/oauth/github/callback odrzuca nieprawidłowy parametr state (ochrona CSRF)', async () => {
      const res = await request(app).get('/api/auth/oauth/github/callback?code=fake&state=invalid_state');

      expect(res.status).toBe(302);
      expect(res.headers.location).toContain('catchme://oauth/callback');
      expect(res.headers.location).toContain('error=invalid_state');
    });
  });
});

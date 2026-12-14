const express = require('express');
const request = require('supertest');
const AppError = require('../../utils/AppError');
const logger = require('../../utils/logger');
const requestLogger = require('../../middleware/requestLogger');
const { errorHandler, notFoundHandler } = require('../../middleware/errorHandler');

function buildTestApp() {
  const app = express();
  app.use(requestLogger);
  app.use(express.json());

  app.get('/ok', (req, res) => {
    res.status(200).json({ ok: true, requestId: req.requestId });
  });

  app.post('/echo', (req, res) => {
    res.status(200).json({ received: true });
  });

  app.get('/app-error', (req, res, next) => {
    next(new AppError('Brak uprawnień do grupy.', 403, 'FORBIDDEN_GROUP'));
  });

  app.get('/pg-duplicate', (req, res, next) => {
    const pgErr = new Error('duplicate key value violates unique constraint');
    pgErr.code = '23505';
    next(pgErr);
  });

  app.get('/pg-invalid-syntax', (req, res, next) => {
    const pgErr = new Error('invalid input syntax for type uuid');
    pgErr.code = '22P02';
    next(pgErr);
  });

  app.get('/jwt-error', (req, res, next) => {
    const jwtErr = new Error('invalid signature');
    jwtErr.name = 'JsonWebTokenError';
    next(jwtErr);
  });

  app.get('/jwt-expired', (req, res, next) => {
    const jwtErr = new Error('jwt expired');
    jwtErr.name = 'TokenExpiredError';
    next(jwtErr);
  });

  app.get('/validation-error', (req, res, next) => {
    const valErr = new Error('Pole email ma niepoprawny format.');
    valErr.name = 'ValidationError';
    next(valErr);
  });

  app.get('/unexpected-error', (req, res, next) => {
    next(new Error('Wrażliwy błąd wewnętrzny: tajne dane SQL'));
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

describe('errorHandler & requestLogger middleware', () => {
  const originalNodeEnv = process.env.NODE_ENV;
  let warnSpy;
  let errorSpy;
  let httpSpy;

  beforeEach(() => {
    warnSpy = jest.spyOn(logger, 'warn').mockImplementation(() => {});
    errorSpy = jest.spyOn(logger, 'error').mockImplementation(() => {});
    httpSpy = jest.spyOn(logger, 'http').mockImplementation(() => {});
  });

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    jest.restoreAllMocks();
  });

  test('obsługuje własny błąd operacyjny AppError i zwraca spójny JSON z requestId', async () => {
    const app = buildTestApp();
    const res = await request(app).get('/app-error');

    expect(res.status).toBe(403);
    expect(res.headers['x-request-id']).toBeDefined();
    expect(res.body.status).toBe('fail');
    expect(res.body.code).toBe('FORBIDDEN_GROUP');
    expect(res.body.error).toBe('Brak uprawnień do grupy.');
    expect(res.body.requestId).toBe(res.headers['x-request-id']);
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });

  test('mapuje błąd PostgreSQL 23505 na 409 Conflict', async () => {
    const app = buildTestApp();
    const res = await request(app).get('/pg-duplicate');

    expect(res.status).toBe(409);
    expect(res.body.code).toBe('DB_DUPLICATE_ENTRY');
    expect(res.body.error).toContain('już istnieje');
  });

  test('mapuje błąd PostgreSQL 22P02 na 400 Bad Request', async () => {
    const app = buildTestApp();
    const res = await request(app).get('/pg-invalid-syntax');

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('DB_INVALID_INPUT');
  });

  test('obsługuje uszkodzony JSON w body jako 400 INVALID_JSON', async () => {
    const app = buildTestApp();
    const res = await request(app)
      .post('/echo')
      .set('Content-Type', 'application/json')
      .send('{"email": "broken');

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_JSON');
    expect(res.body.error).toContain('JSON');
    expect(res.headers['x-request-id']).toBeDefined();
  });

  test('mapuje błędy JWT (JsonWebTokenError i TokenExpiredError) na 401', async () => {
    const app = buildTestApp();

    const invalidRes = await request(app).get('/jwt-error');
    expect(invalidRes.status).toBe(401);
    expect(invalidRes.body.code).toBe('INVALID_TOKEN');

    const expiredRes = await request(app).get('/jwt-expired');
    expect(expiredRes.status).toBe(401);
    expect(expiredRes.body.code).toBe('TOKEN_EXPIRED');
  });

  test('mapuje ValidationError na 400 VALIDATION_ERROR', async () => {
    const app = buildTestApp();
    const res = await request(app).get('/validation-error');

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(res.body.error).toBe('Pole email ma niepoprawny format.');
  });

  test('zwraca 404 ROUTE_NOT_FOUND dla nieistniejącego endpointu', async () => {
    const app = buildTestApp();
    const res = await request(app).get('/api/nieistniejacy');

    expect(res.status).toBe(404);
    expect(res.body.code).toBe('ROUTE_NOT_FOUND');
    expect(res.body.error).toContain('/api/nieistniejacy');
  });

  test('ukrywa stack trace i szczegóły nieoczekiwanego błędu 500 w produkcji', async () => {
    process.env.NODE_ENV = 'production';
    const app = buildTestApp();

    const res = await request(app).get('/unexpected-error');

    expect(res.status).toBe(500);
    expect(res.body.status).toBe('error');
    expect(res.body.code).toBe('INTERNAL_ERROR');
    expect(res.body.error).toBe('Wystąpił nieoczekiwany błąd serwera.');
    expect(res.body.stack).toBeUndefined();
    expect(errorSpy).toHaveBeenCalledTimes(1);
  });

  test('dołącza stack trace w trybie deweloperskim dla celów diagnostycznych', async () => {
    process.env.NODE_ENV = 'development';
    const app = buildTestApp();

    const res = await request(app).get('/unexpected-error');

    expect(res.status).toBe(500);
    expect(res.body.stack).toBeDefined();
    expect(errorSpy).toHaveBeenCalledTimes(1);
  });

  test('requestLogger nadaje X-Request-Id, mierzy czas i maskuje wrażliwe pola', async () => {
    const app = buildTestApp();

    const res = await request(app)
      .post('/echo')
      .set('Authorization', 'Bearer super-tajny-token')
      .send({
        email: 'jan@catchme.app',
        password: 'MojeTajneHaslo123!',
        nested: { current_password: 'StareHaslo' },
      });

    expect(res.status).toBe(200);
    expect(res.headers['x-request-id']).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    );
    expect(httpSpy).toHaveBeenCalledTimes(1);

    const [, meta] = httpSpy.mock.calls[0];
    expect(meta.method).toBe('POST');
    expect(meta.url).toBe('/echo');
    expect(meta.statusCode).toBe(200);
    expect(typeof meta.durationMs).toBe('number');
    expect(meta.headers.authorization).toBe('[REDACTED]');
    expect(meta.body.email).toBe('jan@catchme.app');
    expect(meta.body.password).toBe('[REDACTED]');
    expect(meta.body.nested.current_password).toBe('[REDACTED]');
  });
});

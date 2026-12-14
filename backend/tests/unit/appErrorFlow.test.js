jest.mock('../../config/db', () => ({
  query: jest.fn(),
  end: jest.fn(),
}));

const request = require('supertest');
const app = require('../../server');

describe('App integration smoke tests (Error Handling & Request ID)', () => {
  test('GET /api/health zwraca 200 oraz nagłówek X-Request-Id', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
    expect(res.headers['x-request-id']).toBeDefined();
  });

  test('GET /api/nieistniejacy-endpoint zwraca spójny JSON 404 z kodem ROUTE_NOT_FOUND', async () => {
    const res = await request(app).get('/api/nieistniejacy-endpoint');

    expect(res.status).toBe(404);
    expect(res.body.code).toBe('ROUTE_NOT_FOUND');
    expect(res.body.error).toContain('/api/nieistniejacy-endpoint');
    expect(res.body.requestId).toBe(res.headers['x-request-id']);
  });

  test('POST /api/auth/login z uszkodzonym JSON zwraca 400 INVALID_JSON', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": "broken-json"');

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_JSON');
    expect(res.body).toHaveProperty('error');
  });
});

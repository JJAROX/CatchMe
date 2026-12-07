jest.mock('../../config/db', () => ({
  query: jest.fn(),
}));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const pool = require('../../config/db');
const app = require('../../server');

describe('Integration Tests: CatchMe Express API (HTTP -> Router -> Middleware -> Controller -> JSON)', () => {
  let authToken;
  let consoleErrorSpy;

  beforeAll(() => {
    process.env.JWT_SECRET = 'integration-test-secret';
    authToken = jwt.sign(
      { userId: 'user-uuid-123', email: 'tester@catchme.app' },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );
  });

  beforeEach(() => {
    jest.clearAllMocks();
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  describe('Healthcheck & Routing (404 / Malformed JSON)', () => {
    test('GET /api/health zwraca status 200 i { status: "ok" }', async () => {
      const res = await request(app).get('/api/health');

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/application\/json/);
      expect(res.body).toEqual({ status: 'ok' });
    });

    test('GET /api/nieistniejacy-endpoint zwraca 404 w formacie JSON', async () => {
      const res = await request(app).get('/api/nieistniejacy-endpoint');

      expect(res.status).toBe(404);
      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('/api/nieistniejacy-endpoint');
    });

    test('POST z uszkodzonym formatem JSON zwraca 400', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .set('Content-Type', 'application/json')
        .send('{"email": "broken-json"');

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });
  });

  describe('Auth Middleware & Endpoints (/api/auth/*)', () => {
    test('GET /api/auth/me bez tokenu zwraca 401', async () => {
      const res = await request(app).get('/api/auth/me');

      expect(res.status).toBe(401);
      expect(res.body.error).toContain('Brak tokenu');
    });

    test('GET /api/auth/me z niepoprawnym tokenem zwraca 401', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer nieprawidlowy.token.jwt');

      expect(res.status).toBe(401);
      expect(res.body.error).toContain('nieprawidłowy');
    });

    test('GET /api/auth/me z poprawnym tokenem zwraca 200 i dane użytkownika', async () => {
      const mockUser = {
        id: 'user-uuid-123',
        full_name: 'Jan Testowy',
        email: 'tester@catchme.app',
      };
      pool.query.mockResolvedValueOnce({ rows: [mockUser] });

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockUser);
    });

    test('POST /api/auth/login zwraca 200 i token JWT dla poprawnych danych', async () => {
      const passwordHash = await bcrypt.hash('Haslo1234!', 4);
      pool.query.mockResolvedValueOnce({
        rows: [
          {
            id: 'user-uuid-123',
            full_name: 'Jan Testowy',
            email: 'tester@catchme.app',
            password_hash: passwordHash,
          },
        ],
      });

      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'tester@catchme.app', password: 'Haslo1234!' });

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('token');
      expect(res.body.user.email).toBe('tester@catchme.app');
    });
  });

  describe('Groups API (/api/groups)', () => {
    test('GET /api/groups zwraca 200 i tablicę grup', async () => {
      const mockGroups = [
        {
          id: 1,
          name: 'Planszówkowa ekipa',
          members_count: 6,
          next_meeting: 'Piątek 19:00 · Kufle i Kapsle',
          invite_link: 'catchme.app/join/abc123',
          icon: 'person.3',
          color_theme: 'green',
        },
      ];
      pool.query.mockResolvedValueOnce({ rows: mockGroups });

      const res = await request(app)
        .get('/api/groups')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockGroups);
    });

    test('POST /api/groups z poprawnym payloadem zwraca 201 i nową grupę', async () => {
      const created = {
        id: 2,
        name: 'Ekipa ze studiów',
        members_count: 1,
        next_meeting: 'Brak zaplanowanych spotkań',
        invite_link: 'catchme.app/join/f1e2d3',
        icon: 'person.3',
        color_theme: 'green',
      };
      pool.query.mockResolvedValueOnce({ rows: [created] });

      const res = await request(app)
        .post('/api/groups')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'Ekipa ze studiów' });

      expect(res.status).toBe(201);
      expect(res.body).toEqual(created);
    });

    test('POST /api/groups z pustą nazwą (niepoprawny payload) zwraca 400', async () => {
      const res = await request(app)
        .post('/api/groups')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: '   ' });

      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: 'Nazwa grupy jest wymagana.' });
      expect(pool.query).not.toHaveBeenCalled();
    });
  });

  describe('Meetings & Match-Slots API (/api/meetings)', () => {
    test('GET /api/meetings zwraca 200 i listę spotkań', async () => {
      const mockMeetings = [
        {
          id: 7,
          day_label: '23',
          month_label: 'PAŹ',
          title: 'Spotkanie: Ciao a Tutti',
          details: 'Piątek 19:00 · al. Niepodległości 217, Warszawa',
          group_name: 'Planszówkowa ekipa',
          location_choice: 'Pizzeria',
          place_name: 'Ciao a Tutti',
          address: 'al. Niepodległości 217, Warszawa',
          latitude: 52.2156,
          longitude: 21.0072,
          is_highlighted: true,
          votes_count: 2,
        },
      ];
      pool.query.mockResolvedValueOnce({ rows: mockMeetings });

      const res = await request(app)
        .get('/api/meetings')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockMeetings);
    });

    test('POST /api/meetings z poprawnym payloadem zwraca 201', async () => {
      const createdMeeting = {
        id: 12,
        day_label: '23',
        month_label: 'PAŹ',
        title: 'Spotkanie: Kufle i Kapsle',
        details: 'Piątek 19:00 · Nowogrodzka 25, Warszawa',
        group_name: 'Planszówkowa ekipa',
        location_choice: 'Pub',
        place_name: 'Kufle i Kapsle',
        address: 'Nowogrodzka 25, Warszawa',
        latitude: 52.2286,
        longitude: 21.0124,
        is_highlighted: true,
      };
      pool.query
        .mockResolvedValueOnce({ rows: [createdMeeting] })
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [] });

      const res = await request(app)
        .post('/api/meetings')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          day_label: '23',
          month_label: 'PAŹ',
          slot_title: 'Piątek 19:00',
          group_name: 'Planszówkowa ekipa',
          location_choice: 'Pub',
          place_name: 'Kufle i Kapsle',
          address: 'Nowogrodzka 25, Warszawa',
          latitude: 52.2286,
          longitude: 21.0124,
        });

      expect(res.status).toBe(201);
      expect(res.body.votes_count).toBe(1);
      expect(res.body.place_name).toBe('Kufle i Kapsle');
    });

    test('POST /api/meetings z niepoprawnymi współrzędnymi zwraca 400', async () => {
      const res = await request(app)
        .post('/api/meetings')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          slot_title: 'Piątek 19:00',
          group_name: 'Planszówkowa ekipa',
          location_choice: 'Pub',
          latitude: 999,
          longitude: 21.0,
        });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    test('POST /api/meetings/match-slots zwraca 200 i posortowane propozycje terminów', async () => {
      pool.query.mockResolvedValueOnce({ rows: [{ members_count: 5 }] });

      const res = await request(app)
        .post('/api/meetings/match-slots')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ group_name: 'Planszówkowa ekipa', range_type: 'weekend' });

      expect(res.status).toBe(200);
      expect(res.body.total_members).toBe(5);
      expect(Array.isArray(res.body.slots)).toBe(true);
      expect(res.body.slots[0].is_best).toBe(true);
    });

    test('POST /api/meetings/:id/vote zwraca 404 dla nieistniejącego spotkania', async () => {
      pool.query.mockResolvedValueOnce({ rows: [] });

      const res = await request(app)
        .post('/api/meetings/9999/vote')
        .set('Authorization', `Bearer ${authToken}`)
        .send({});

      expect(res.status).toBe(404);
      expect(res.body).toEqual({ error: 'Spotkanie nie istnieje.' });
    });
  });

  describe('Friends API (/api/friends)', () => {
    test('GET /api/friends zwraca 200 z listą znajomych i zaproszeń', async () => {
      pool.query
        .mockResolvedValueOnce({ rows: [] }) // incoming
        .mockResolvedValueOnce({
          rows: [
            {
              id: 'f1',
              user_id: 'u2',
              full_name: 'Kasia Nowak',
              email: 'kasia@catchme.app',
              status: 'accepted',
            },
          ],
        });

      const res = await request(app)
        .get('/api/friends')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body.incoming_requests).toEqual([]);
      expect(res.body.friends).toHaveLength(1);
    });

    test('PATCH /api/friends/:id z niedozwoloną akcją zwraca 400', async () => {
      const res = await request(app)
        .patch('/api/friends/f1')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ action: 'delete_all' });

      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: 'Dozwolone akcje to accept lub reject.' });
    });
  });
});

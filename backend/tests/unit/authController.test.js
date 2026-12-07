jest.mock('../../config/db', () => ({
  query: jest.fn(),
}));

const bcrypt = require('bcryptjs');
const pool = require('../../config/db');
const authController = require('../../controllers/authController');

function createMockRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

describe('Unit Tests: authController', () => {
  let consoleErrorSpy;

  beforeAll(() => {
    process.env.JWT_SECRET = 'test-unit-jwt-secret';
  });

  beforeEach(() => {
    jest.clearAllMocks();
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  describe('register', () => {
    test('zwraca 400 przy niepoprawnym haśle (< 8 znaków)', async () => {
      const req = {
        body: { full_name: 'Anna Nowak', email: 'anna@example.com', password: '123' },
      };
      const res = createMockRes();

      await authController.register(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(pool.query).not.toHaveBeenCalled();
    });

    test('zwraca 409 gdy konto o podanym e-mailu już istnieje', async () => {
      pool.query.mockResolvedValueOnce({ rows: [{ id: 'existing-id' }] });

      const req = {
        body: { full_name: 'Anna Nowak', email: 'anna@example.com', password: 'password123' },
      };
      const res = createMockRes();

      await authController.register(req, res);

      expect(res.status).toHaveBeenCalledWith(409);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Konto z tym adresem e-mail już istnieje.',
      });
    });

    test('zwraca 201 z tokenem JWT i danymi użytkownika po poprawnej rejestracji', async () => {
      const newUser = { id: 'uuid-1', full_name: 'Anna Nowak', email: 'anna@example.com' };
      pool.query
        .mockResolvedValueOnce({ rows: [] }) // check existing
        .mockResolvedValueOnce({ rows: [newUser] }); // insert

      const req = {
        body: { full_name: 'Anna Nowak', email: 'Anna@Example.com', password: 'password123' },
      };
      const res = createMockRes();

      await authController.register(req, res);

      expect(res.status).toHaveBeenCalledWith(201);
      const responsePayload = res.json.mock.calls[0][0];
      expect(responsePayload.user).toEqual(newUser);
      expect(typeof responsePayload.token).toBe('string');
      expect(responsePayload.token.split('.')).toHaveLength(3);
    });
  });

  describe('login', () => {
    test('zwraca 200 i token JWT dla poprawnych danych logowania', async () => {
      const hash = await bcrypt.hash('secret123', 4);
      pool.query.mockResolvedValueOnce({
        rows: [
          {
            id: 'uuid-1',
            full_name: 'Anna Nowak',
            email: 'anna@example.com',
            password_hash: hash,
          },
        ],
      });

      const req = { body: { email: 'anna@example.com', password: 'secret123' } };
      const res = createMockRes();

      await authController.login(req, res);

      expect(res.status).toHaveBeenCalledWith(200);
      const payload = res.json.mock.calls[0][0];
      expect(payload.user).toEqual({
        id: 'uuid-1',
        full_name: 'Anna Nowak',
        email: 'anna@example.com',
      });
      expect(payload.token).toBeDefined();
    });

    test('zwraca 401 dla błędnego hasła', async () => {
      const hash = await bcrypt.hash('correct-pass', 4);
      pool.query.mockResolvedValueOnce({
        rows: [
          {
            id: 'uuid-1',
            full_name: 'Anna Nowak',
            email: 'anna@example.com',
            password_hash: hash,
          },
        ],
      });

      const req = { body: { email: 'anna@example.com', password: 'wrong-password' } };
      const res = createMockRes();

      await authController.login(req, res);

      expect(res.status).toHaveBeenCalledWith(401);
    });
  });

  describe('getMe', () => {
    test('zwraca 404 gdy użytkownik nie istnieje', async () => {
      pool.query.mockResolvedValueOnce({ rows: [] });

      const req = { user: { userId: 'missing-id' } };
      const res = createMockRes();

      await authController.getMe(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
    });

    test('zwraca 200 i profil zalogowanego użytkownika', async () => {
      const user = { id: 'uuid-1', full_name: 'Jan', email: 'jan@example.com' };
      pool.query.mockResolvedValueOnce({ rows: [user] });

      const req = { user: { userId: 'uuid-1' } };
      const res = createMockRes();

      await authController.getMe(req, res);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(user);
    });
  });
});

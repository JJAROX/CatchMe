jest.mock('../../config/db', () => ({
  query: jest.fn(),
}));

const pool = require('../../config/db');
const dyspoController = require('../../controllers/dyspoController');

function createMockRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

describe('Unit Tests: dyspoController', () => {
  let consoleErrorSpy;

  beforeEach(() => {
    jest.clearAllMocks();
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  describe('getAllDyspos', () => {
    test('zwraca status 200 oraz listę aktywnych dyspozycji z bazy', async () => {
      const mockRows = [
        {
          id: 'd1',
          user_id: 'u1',
          user_name: 'Jan Kowalski',
          location_zone: 'Budynek B5',
          intent_icon: '☕️',
          start_time: '2026-10-20T12:00:00.000Z',
          end_time: '2026-10-20T13:00:00.000Z',
        },
      ];
      pool.query.mockResolvedValueOnce({ rows: mockRows });

      const req = {};
      const res = createMockRes();

      await dyspoController.getAllDyspos(req, res);

      expect(pool.query).toHaveBeenCalledTimes(1);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(mockRows);
    });

    test('zwraca status 500 w przypadku błędu bazy danych', async () => {
      pool.query.mockRejectedValueOnce(new Error('Connection refused'));

      const req = {};
      const res = createMockRes();

      await dyspoController.getAllDyspos(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Błąd serwera podczas odczytu danych',
      });
    });
  });

  describe('addDyspo', () => {
    test('zwraca status 201 i zapisuje poprawną dyspozycję w bazie', async () => {
      const createdRow = {
        id: 'd2',
        user_id: 'u1',
        location_zone: 'Miasteczko',
        intent_icon: '🍻',
        start_time: new Date().toISOString(),
        end_time: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      };
      pool.query.mockResolvedValueOnce({ rows: [createdRow] });

      const req = {
        body: {
          user_id: 'u1',
          location_zone: 'Miasteczko',
          intent_icon: '🍻',
          duration: 60,
        },
      };
      const res = createMockRes();

      await dyspoController.addDyspo(req, res);

      expect(pool.query).toHaveBeenCalledTimes(1);
      const [sql, params] = pool.query.mock.calls[0];
      expect(sql).toContain('INSERT INTO dyspos');
      expect(params[0]).toBe('u1');
      expect(params[1]).toBe('Miasteczko');
      expect(params[2]).toBe('🍻');
      expect(params[3]).toBeInstanceOf(Date);
      expect(params[4]).toBeInstanceOf(Date);
      expect(params[4].getTime() - params[3].getTime()).toBe(60 * 60 * 1000);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith({
        message: 'Dyspozycja trwale zapisana w bazie danych',
        dyspo: createdRow,
      });
    });

    test('zwraca status 400 gdy brakuje wymaganych pól', async () => {
      const req = {
        body: {
          user_id: 'u1',
          location_zone: 'Biblioteka',
        },
      };
      const res = createMockRes();

      await dyspoController.addDyspo(req, res);

      expect(pool.query).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: expect.stringContaining('Wymagane pola'),
      });
    });

    test('zwraca status 400 gdy czas trwania (duration) jest niedodatni lub nie jest liczbą', async () => {
      const invalidCases = [
        { user_id: 'u1', location_zone: 'Rynek', intent_icon: '☕️', duration: 0 },
        { user_id: 'u1', location_zone: 'Rynek', intent_icon: '☕️', duration: -15 },
        { user_id: 'u1', location_zone: 'Rynek', intent_icon: '☕️', duration: '60' },
      ];

      for (const body of invalidCases) {
        const res = createMockRes();
        await dyspoController.addDyspo({ body }, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(pool.query).not.toHaveBeenCalled();
      }
    });

    test('zwraca status 500 gdy zapis do bazy danych rzuci wyjątek', async () => {
      pool.query.mockRejectedValueOnce(new Error('DB write error'));

      const req = {
        body: {
          user_id: 'u1',
          location_zone: 'Budynek B5',
          intent_icon: '💻',
          duration: 45,
        },
      };
      const res = createMockRes();

      await dyspoController.addDyspo(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Błąd serwera podczas zapisu danych',
      });
    });
  });
});

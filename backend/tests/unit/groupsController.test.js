jest.mock('../../config/db', () => ({
  query: jest.fn(),
}));

const pool = require('../../config/db');
const groupsController = require('../../controllers/groupsController');

function createMockRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

describe('Unit Tests: groupsController', () => {
  let consoleErrorSpy;

  beforeEach(() => {
    jest.clearAllMocks();
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  describe('getAllGroups', () => {
    test('zwraca status 200 i listę grup', async () => {
      const mockGroups = [
        {
          id: 1,
          name: 'Planszówkowa ekipa',
          members_count: 5,
          next_meeting: 'Piątek 19:00 · Kufle i Kapsle',
          invite_link: 'catchme.app/join/a1b2c3',
          icon: 'person.3',
          color_theme: 'green',
        },
      ];
      pool.query.mockResolvedValueOnce({ rows: mockGroups });

      const res = createMockRes();
      await groupsController.getAllGroups({}, res);

      expect(pool.query).toHaveBeenCalledTimes(1);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(mockGroups);
    });

    test('zwraca status 500 przy błędzie odczytu z bazy', async () => {
      pool.query.mockRejectedValueOnce(new Error('DB error'));

      const res = createMockRes();
      await groupsController.getAllGroups({}, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Nie udało się pobrać listy grup z bazy danych.',
      });
    });
  });

  describe('createGroup', () => {
    test('zwraca status 201 i tworzy grupę z wygenerowanym linkiem zaproszenia', async () => {
      const createdGroup = {
        id: 10,
        name: 'Ekipa na piłkę',
        members_count: 1,
        next_meeting: 'Brak zaplanowanych spotkań',
        invite_link: 'catchme.app/join/abcdef',
        icon: 'person.3',
        color_theme: 'green',
      };
      pool.query.mockResolvedValueOnce({ rows: [createdGroup] });

      const req = { body: { name: '  Ekipa na piłkę  ' } };
      const res = createMockRes();

      await groupsController.createGroup(req, res);

      expect(pool.query).toHaveBeenCalledTimes(1);
      const [, params] = pool.query.mock.calls[0];
      expect(params[0]).toBe('Ekipa na piłkę');
      expect(params[1]).toMatch(/^catchme\.app\/join\/[a-f0-9]{6}$/);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(createdGroup);
    });

    test('zwraca status 400 gdy nazwa grupy jest pusta lub zawiera same spacje', async () => {
      for (const body of [{}, { name: '' }, { name: '   ' }]) {
        const res = createMockRes();
        await groupsController.createGroup({ body }, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith({ error: 'Nazwa grupy jest wymagana.' });
        expect(pool.query).not.toHaveBeenCalled();
      }
    });

    test('zwraca status 500 przy błędzie zapisu grupy do bazy', async () => {
      pool.query.mockRejectedValueOnce(new Error('Insert failed'));

      const res = createMockRes();
      await groupsController.createGroup({ body: { name: 'Studia' } }, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Nie udało się zapisać nowej grupy w bazie danych.',
      });
    });
  });
});

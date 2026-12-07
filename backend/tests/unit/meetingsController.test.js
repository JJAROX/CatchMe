jest.mock('../../config/db', () => ({
  query: jest.fn(),
}));

const pool = require('../../config/db');
const meetingsController = require('../../controllers/meetingsController');

function createMockRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

describe('Unit Tests: meetingsController', () => {
  let consoleErrorSpy;

  beforeEach(() => {
    jest.clearAllMocks();
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  describe('getAllMeetings', () => {
    test('zwraca status 200 i listę spotkań z liczbą głosów', async () => {
      const mockMeetings = [
        {
          id: 1,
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
          votes_count: 3,
        },
      ];
      pool.query.mockResolvedValueOnce({ rows: mockMeetings });

      const res = createMockRes();
      await meetingsController.getAllMeetings({}, res);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(mockMeetings);
    });

    test('zwraca status 500 przy błędzie bazy', async () => {
      pool.query.mockRejectedValueOnce(new Error('DB failure'));

      const res = createMockRes();
      await meetingsController.getAllMeetings({}, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Nie udało się pobrać nadchodzących spotkań.',
      });
    });
  });

  describe('matchSlots', () => {
    test('zwraca status 200 i dopasowane sloty na podstawie liczby członków grupy', async () => {
      pool.query.mockResolvedValueOnce({ rows: [{ members_count: 6 }] });

      const req = { body: { group_name: 'Planszówkowa ekipa', range_type: 'week' } };
      const res = createMockRes();

      await meetingsController.matchSlots(req, res);

      expect(pool.query).toHaveBeenCalledWith(
        'SELECT members_count FROM groups WHERE name = $1 LIMIT 1',
        ['Planszówkowa ekipa']
      );
      expect(res.status).toHaveBeenCalledWith(200);
      const payload = res.json.mock.calls[0][0];
      expect(payload.group_name).toBe('Planszówkowa ekipa');
      expect(payload.range_type).toBe('week');
      expect(payload.total_members).toBe(6);
      expect(payload.slots).toHaveLength(3);
      expect(payload.slots[0].is_best).toBe(true);
    });

    test('używa domyślnej liczby 8 członków gdy grupa nie istnieje w bazie', async () => {
      pool.query.mockResolvedValueOnce({ rows: [] });

      const req = { body: { group_name: 'Nieistniejąca', range_type: 'weekend' } };
      const res = createMockRes();

      await meetingsController.matchSlots(req, res);

      expect(res.status).toHaveBeenCalledWith(200);
      const payload = res.json.mock.calls[0][0];
      expect(payload.total_members).toBe(8);
      expect(payload.range_type).toBe('weekend');
    });
  });

  describe('createMeetingVote', () => {
    test('zwraca status 201, zapisuje spotkanie, oddaje głos i aktualizuje grupę', async () => {
      const insertedMeeting = {
        id: 42,
        day_label: '23',
        month_label: 'PAŹ',
        title: 'Spotkanie: Kufle i Kapsle',
        details: 'Piątek 19:00 · Nowogrodzka 25',
        group_name: 'Ekipa',
        location_choice: 'Pub',
        place_name: 'Kufle i Kapsle',
        address: 'Nowogrodzka 25',
        latitude: 52.2286,
        longitude: 21.0124,
        is_highlighted: true,
      };

      pool.query
        .mockResolvedValueOnce({ rows: [insertedMeeting] }) // INSERT meetings
        .mockResolvedValueOnce({ rows: [] }) // INSERT meeting_votes
        .mockResolvedValueOnce({ rows: [] }); // UPDATE groups

      const req = {
        user: { userId: 'user-uuid-1' },
        body: {
          day_label: '23',
          month_label: 'PAŹ',
          slot_title: 'Piątek 19:00',
          group_name: 'Ekipa',
          location_choice: 'Pub',
          place_name: 'Kufle i Kapsle',
          address: 'Nowogrodzka 25',
          latitude: 52.2286,
          longitude: 21.0124,
        },
      };
      const res = createMockRes();

      await meetingsController.createMeetingVote(req, res);

      expect(pool.query).toHaveBeenCalledTimes(3);
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith({
        ...insertedMeeting,
        votes_count: 1,
      });
    });

    test('zwraca status 400 przy niepoprawnych danych wejściowych lub błędnych współrzędnych', async () => {
      const req = {
        body: {
          slot_title: 'Piątek 19:00',
          group_name: 'Ekipa',
          location_choice: 'Pub',
          latitude: 120.5, // poza zakresem -90..90
          longitude: 21.0,
        },
      };
      const res = createMockRes();

      await meetingsController.createMeetingVote(req, res);

      expect(pool.query).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: expect.stringContaining('latitude'),
      });
    });

    test('zwraca status 500 przy błędzie bazy danych', async () => {
      pool.query.mockRejectedValueOnce(new Error('DB insert error'));

      const req = {
        body: {
          slot_title: 'Piątek 19:00',
          group_name: 'Ekipa',
          location_choice: 'Pub',
        },
      };
      const res = createMockRes();

      await meetingsController.createMeetingVote(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('voteForMeeting', () => {
    test('zwraca status 400 dla nieprawidłowego ID spotkania', async () => {
      const req = { params: { id: 'abc' }, user: { userId: 'u1' } };
      const res = createMockRes();

      await meetingsController.voteForMeeting(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(pool.query).not.toHaveBeenCalled();
    });

    test('zwraca status 404 gdy spotkanie nie istnieje', async () => {
      pool.query.mockResolvedValueOnce({ rows: [] });

      const req = { params: { id: '999' }, user: { userId: 'u1' } };
      const res = createMockRes();

      await meetingsController.voteForMeeting(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Spotkanie nie istnieje.' });
    });

    test('zwraca status 200 i zaktualizowaną liczbę głosów', async () => {
      pool.query
        .mockResolvedValueOnce({ rows: [{ id: 5 }] })
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [{ votes_count: 4 }] });

      const req = { params: { id: '5' }, user: { userId: 'u1' } };
      const res = createMockRes();

      await meetingsController.voteForMeeting(req, res);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({ meeting_id: 5, votes_count: 4 });
    });
  });
});

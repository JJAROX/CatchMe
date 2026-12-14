const pool = require('../../config/db');
const logger = require('../../utils/logger');

describe('db.js retry mechanism (connectWithRetry & queryWithRetry)', () => {
  beforeEach(() => {
    jest.spyOn(logger, 'info').mockImplementation(() => {});
    jest.spyOn(logger, 'warn').mockImplementation(() => {});
    jest.spyOn(logger, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('connectWithRetry ponawia połączenie po przejściowym błędzie i kończy sukcesem', async () => {
    const connErr = new Error('Connection refused');
    connErr.code = 'ECONNREFUSED';

    const querySpy = jest
      .spyOn(pool, 'query')
      .mockRejectedValueOnce(connErr)
      .mockResolvedValueOnce({ rows: [{ now: new Date().toISOString() }] });

    const connected = await pool.connectWithRetry({ maxRetries: 3, baseDelayMs: 5 });

    expect(connected).toBe(true);
    expect(querySpy).toHaveBeenCalledTimes(2);
    expect(logger.warn).toHaveBeenCalledTimes(1);
    expect(logger.info).toHaveBeenCalledTimes(1);
  });

  test('queryWithRetry ponawia zapytanie dla przejściowego błędu 57P01 i zwraca wynik', async () => {
    const transientErr = new Error('terminating connection due to administrator command');
    transientErr.code = '57P01';

    const querySpy = jest
      .spyOn(pool, 'query')
      .mockRejectedValueOnce(transientErr)
      .mockResolvedValueOnce({ rows: [{ id: 1 }] });

    const result = await pool.queryWithRetry('SELECT 1', [], { maxRetries: 3, baseDelayMs: 5 });

    expect(result.rows).toEqual([{ id: 1 }]);
    expect(querySpy).toHaveBeenCalledTimes(2);
  });

  test('queryWithRetry nie ponawia błędów logicznych (np. 23505)', async () => {
    const duplicateErr = new Error('duplicate key');
    duplicateErr.code = '23505';

    const querySpy = jest.spyOn(pool, 'query').mockRejectedValueOnce(duplicateErr);

    await expect(
      pool.queryWithRetry('INSERT INTO users ...', [], { maxRetries: 3, baseDelayMs: 5 })
    ).rejects.toThrow('duplicate key');

    expect(querySpy).toHaveBeenCalledTimes(1);
  });
});

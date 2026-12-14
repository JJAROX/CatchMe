const AppError = require('../../utils/AppError');

describe('AppError', () => {
  test('tworzy błąd operacyjny 4xx ze statusem "fail"', () => {
    const err = new AppError('Nie znaleziono zasobu.', 404, 'RESOURCE_NOT_FOUND');

    expect(err).toBeInstanceOf(Error);
    expect(err).toBeInstanceOf(AppError);
    expect(err.message).toBe('Nie znaleziono zasobu.');
    expect(err.statusCode).toBe(404);
    expect(err.status).toBe('fail');
    expect(err.code).toBe('RESOURCE_NOT_FOUND');
    expect(err.isOperational).toBe(true);
    expect(err.stack).toBeDefined();
  });

  test('tworzy błąd operacyjny 5xx ze statusem "error" oraz domyślnymi wartościami', () => {
    const err = new AppError('Błąd wewnętrzny');

    expect(err.statusCode).toBe(500);
    expect(err.status).toBe('error');
    expect(err.code).toBe('INTERNAL_ERROR');
    expect(err.isOperational).toBe(true);
  });
});

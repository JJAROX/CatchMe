const { validateRegisterInput, validateLoginInput } = require('../../utils/authValidation');
const { validateCoordinates, validateMeetingInput } = require('../../utils/meetingValidation');
const {
  rankProposedSlots,
  buildCandidatesForRange,
  tallyLocationVotes,
} = require('../../utils/schedulingEngine');

describe('Unit Tests: utils (walidacja i silnik harmonogramowania)', () => {
  describe('authValidation', () => {
    test('akceptuje poprawne dane rejestracji', () => {
      expect(
        validateRegisterInput({
          fullName: 'Jan Kowalski',
          email: 'jan@catchme.app',
          password: 'strongpassword',
        })
      ).toEqual({ isValid: true, error: null });
    });

    test('odrzuca niepoprawny e-mail i zbyt krótkie hasło', () => {
      expect(
        validateRegisterInput({ fullName: 'Jan', email: 'zly-email', password: 'password123' })
          .isValid
      ).toBe(false);
      expect(
        validateRegisterInput({ fullName: 'Jan', email: 'jan@catchme.app', password: 'short' })
          .isValid
      ).toBe(false);
      expect(validateLoginInput({ email: 'jan@catchme.app', password: '' }).isValid).toBe(false);
    });
  });

  describe('meetingValidation', () => {
    test('akceptuje puste współrzędne (kompatybilność wsteczna) oraz poprawne współrzędne', () => {
      expect(validateCoordinates(null, null)).toEqual({ isValid: true, error: null });
      expect(validateCoordinates(52.2297, 21.0122)).toEqual({ isValid: true, error: null });
    });

    test('odrzuca współrzędne spoza zakresu geograficznego', () => {
      expect(validateCoordinates(95, 21).isValid).toBe(false);
      expect(validateCoordinates(52, -181).isValid).toBe(false);
      expect(validateCoordinates('52', 21).isValid).toBe(false);
    });

    test('waliduje wymagane pola spotkania', () => {
      expect(
        validateMeetingInput({
          slot_title: 'Piątek 19:00',
          group_name: 'Ekipa',
          location_choice: 'Pub',
          latitude: 52.2,
          longitude: 21.0,
        }).isValid
      ).toBe(true);

      expect(
        validateMeetingInput({
          slot_title: '',
          group_name: 'Ekipa',
          location_choice: 'Pub',
        }).isValid
      ).toBe(false);
    });
  });

  describe('schedulingEngine', () => {
    test('rankProposedSlots sortuje sloty malejąco po dostępności i oznacza najlepszy jako is_best', () => {
      const ranked = rankProposedSlots(
        [
          { id: 's1', title: 'Sobota', dateSubtitle: '24 paź', dateShort: '24 paź', availableCount: 3 },
          { id: 's2', title: 'Piątek', dateSubtitle: '23 paź', dateShort: '23 paź', availableCount: 6 },
          { id: 's3', title: 'Niedziela', dateSubtitle: '25 paź', dateShort: '25 paź', availableCount: 0 },
        ],
        6
      );

      expect(ranked).toHaveLength(2);
      expect(ranked[0].id).toBe('s2');
      expect(ranked[0].is_best).toBe(true);
      expect(ranked[0].attendance_ratio).toBe(1);
      expect(ranked[1].is_best).toBe(false);
    });

    test('buildCandidatesForRange zwraca 3 propozycje dla week i weekend', () => {
      const week = buildCandidatesForRange('week', 5);
      const weekend = buildCandidatesForRange('weekend', 5);

      expect(week).toHaveLength(3);
      expect(weekend).toHaveLength(3);
      expect(week[0].id).toBe('tue-1830');
      expect(weekend[0].id).toBe('fri-1900');
    });

    test('tallyLocationVotes poprawnie zlicza głosy i wyłania zwycięzcę', () => {
      const result = tallyLocationVotes([
        { location: 'Pub' },
        { location: 'Pizzeria' },
        { location: 'Pub' },
      ]);

      expect(result.winner).toBe('Pub');
      expect(result.ranking).toEqual([
        { location: 'Pub', count: 2 },
        { location: 'Pizzeria', count: 1 },
      ]);
    });
  });
});

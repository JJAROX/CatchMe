function validateCoordinates(latitude, longitude) {
  if (latitude === undefined || latitude === null || longitude === undefined || longitude === null) {
    return { isValid: true, error: null }; // Pola opcjonalne dla kompatybilności wstecznej
  }

  if (typeof latitude !== 'number' || typeof longitude !== 'number' || Number.isNaN(latitude) || Number.isNaN(longitude)) {
    return { isValid: false, error: 'Współrzędne geograficzne muszą być liczbami.' };
  }

  if (latitude < -90 || latitude > 90) {
    return { isValid: false, error: 'Szerokość geograficzna (latitude) musi mieścić się w przedziale od -90 do 90.' };
  }

  if (longitude < -180 || longitude > 180) {
    return { isValid: false, error: 'Długość geograficzna (longitude) musi mieścić się w przedziale od -180 do 180.' };
  }

  return { isValid: true, error: null };
}

function validateMeetingInput({ slot_title, group_name, location_choice, latitude, longitude }) {
  if (!slot_title || !slot_title.trim()) {
    return { isValid: false, error: 'Termin spotkania jest wymagany.' };
  }
  if (!group_name || !group_name.trim()) {
    return { isValid: false, error: 'Nazwa grupy jest wymagana.' };
  }
  if (!location_choice || !location_choice.trim()) {
    return { isValid: false, error: 'Wybór lokalizacji jest wymagany.' };
  }

  return validateCoordinates(latitude, longitude);
}

module.exports = {
  validateCoordinates,
  validateMeetingInput,
};
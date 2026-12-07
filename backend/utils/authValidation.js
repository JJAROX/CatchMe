const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateRegisterInput({ fullName, email, password }) {
  if (!fullName || !fullName.trim()) {
    return { isValid: false, error: 'Imię jest wymagane.' };
  }
  if (!email || !EMAIL_REGEX.test(email.trim())) {
    return { isValid: false, error: 'Podaj poprawny adres e-mail.' };
  }
  if (!password || password.length < 8) {
    return { isValid: false, error: 'Hasło musi mieć co najmniej 8 znaków.' };
  }
  return { isValid: true, error: null };
}

function validateLoginInput({ email, password }) {
  if (!email || !EMAIL_REGEX.test(email.trim())) {
    return { isValid: false, error: 'Podaj poprawny adres e-mail.' };
  }
  if (!password) {
    return { isValid: false, error: 'Hasło jest wymagane.' };
  }
  return { isValid: true, error: null };
}

module.exports = {
  validateRegisterInput,
  validateLoginInput,
};
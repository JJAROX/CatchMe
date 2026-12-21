const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { validateRegisterInput, validateLoginInput } = require('../utils/authValidation');

function generateToken(user) {
  return jwt.sign(
    { userId: user.id, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
}

exports.register = async (req, res) => {
  const { full_name, email, password } = req.body;
  const validation = validateRegisterInput({ fullName: full_name, email, password });

  if (!validation.isValid) {
    return res.status(400).json({ error: validation.error });
  }

  const normalizedEmail = email.trim().toLowerCase();

  try {
    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [normalizedEmail]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Konto z tym adresem e-mail już istnieje.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const result = await pool.query(
      `INSERT INTO users (full_name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, full_name, email`,
      [full_name.trim(), normalizedEmail, passwordHash]
    );

    const user = result.rows[0];
    const token = generateToken(user);

    res.status(201).json({ token, user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Błąd serwera podczas rejestracji.' });
  }
};

exports.login = async (req, res) => {
  const { email, password } = req.body;
  const validation = validateLoginInput({ email, password });

  if (!validation.isValid) {
    return res.status(400).json({ error: validation.error });
  }

  const normalizedEmail = email.trim().toLowerCase();

  try {
    const result = await pool.query(
      'SELECT id, full_name, email, password_hash FROM users WHERE email = $1',
      [normalizedEmail]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Nieprawidłowy adres e-mail lub hasło.' });
    }

    const userRow = result.rows[0];
    if (!userRow.password_hash) {
      return res.status(401).json({ error: 'Konto nie ma ustawionego hasła.' });
    }

    const isMatch = await bcrypt.compare(password, userRow.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Nieprawidłowy adres e-mail lub hasło.' });
    }

    const user = { id: userRow.id, full_name: userRow.full_name, email: userRow.email };
    const token = generateToken(user);

    res.status(200).json({ token, user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Błąd serwera podczas logowania.' });
  }
};

exports.getMe = async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, full_name, email, oauth_provider FROM users WHERE id = $1',
      [req.user.userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Użytkownik nie został znaleziony.' });
    }

    res.status(200).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Błąd pobierania profilu użytkownika.' });
  }
};

exports.changePassword = async (req, res) => {
  const { current_password, new_password } = req.body;

  if (!current_password || !new_password) {
    return res.status(400).json({ error: 'Podaj obecne oraz nowe hasło.' });
  }
  if (new_password.length < 8) {
    return res.status(400).json({ error: 'Nowe hasło musi mieć co najmniej 8 znaków.' });
  }

  try {
    const result = await pool.query(
      'SELECT password_hash FROM users WHERE id = $1',
      [req.user.userId]
    );

    if (result.rows.length === 0 || !result.rows[0].password_hash) {
      return res.status(404).json({ error: 'Nie znaleziono konta użytkownika.' });
    }

    const isMatch = await bcrypt.compare(current_password, result.rows[0].password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Obecne hasło jest nieprawidłowe.' });
    }

    const newHash = await bcrypt.hash(new_password, 10);
    await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [
      newHash,
      req.user.userId,
    ]);

    res.status(200).json({ message: 'Hasło zostało pomyślnie zmienione.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Nie udało się zmienić hasła.' });
  }
};
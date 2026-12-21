const crypto = require('crypto');
const pool = require('../config/db');

exports.getAllGroups = async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, name, members_count, next_meeting, invite_link, icon, color_theme FROM groups ORDER BY created_at DESC'
    );
    res.status(200).json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Nie udało się pobrać listy grup z bazy danych.' });
  }
};

exports.createGroup = async (req, res) => {
  const { name } = req.body;

  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Nazwa grupy jest wymagana.' });
  }

  const slug = crypto.randomBytes(3).toString('hex');
  const inviteLink = `catchme.app/join/${slug}`;

  try {
    const result = await pool.query(
      `INSERT INTO groups (name, members_count, next_meeting, invite_link, icon, color_theme)
       VALUES ($1, 1, 'Brak zaplanowanych spotkań', $2, 'person.3', 'green')
       RETURNING id, name, members_count, next_meeting, invite_link, icon, color_theme`,
      [name.trim(), inviteLink]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Nie udało się zapisać nowej grupy w bazie danych.' });
  }
};

exports.joinGroup = async (req, res) => {
  const rawCode = req.body?.invite_code;

  if (!rawCode || typeof rawCode !== 'string' || !rawCode.trim()) {
    return res.status(400).json({ error: 'Podaj kod lub link zaproszenia do grupy.' });
  }

  const cleaned = rawCode.trim();
  const codeSegment = cleaned.split('/').filter(Boolean).pop();

  try {
    const groupRes = await pool.query(
      `SELECT id, name, members_count, next_meeting, invite_link, icon, color_theme
       FROM groups
       WHERE LOWER(invite_link) = LOWER($1)
          OR LOWER(invite_link) LIKE LOWER($2)
       LIMIT 1`,
      [cleaned, `%/${codeSegment}`]
    );

    if (groupRes.rows.length === 0) {
      return res.status(404).json({ error: 'Nie znaleziono grupy dla podanego kodu zaproszenia.' });
    }

    const group = groupRes.rows[0];

    const membership = await pool.query(
      `INSERT INTO group_members (group_id, user_id)
       VALUES ($1, $2)
       ON CONFLICT (group_id, user_id) DO NOTHING
       RETURNING id`,
      [group.id, req.user.userId]
    );

    if (membership.rows.length === 0) {
      return res.status(409).json({ error: 'Jesteś już członkiem tej grupy.' });
    }

    const updated = await pool.query(
      `UPDATE groups
       SET members_count = members_count + 1
       WHERE id = $1
       RETURNING id, name, members_count, next_meeting, invite_link, icon, color_theme`,
      [group.id]
    );

    return res.status(200).json(updated.rows[0]);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Nie udało się dołączyć do grupy.' });
  }
};
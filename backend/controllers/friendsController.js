const pool = require('../config/db');

exports.getFriends = async (req, res) => {
  const currentUserId = req.user.userId;

  try {
    const incomingRes = await pool.query(
      `SELECT f.id, u.id AS user_id, u.full_name, u.email, f.status
       FROM friendships f
       JOIN users u ON f.user_id = u.id
       WHERE f.friend_id = $1 AND f.status = 'pending'
       ORDER BY u.full_name ASC`,
      [currentUserId]
    );

    const friendsRes = await pool.query(
      `SELECT f.id, u.id AS user_id, u.full_name, u.email, f.status
       FROM friendships f
       JOIN users u ON (
         CASE WHEN f.user_id = $1 THEN f.friend_id ELSE f.user_id END
       ) = u.id
       WHERE (f.user_id = $1 OR f.friend_id = $1) AND f.status = 'accepted'
       ORDER BY u.full_name ASC`,
      [currentUserId]
    );

    res.status(200).json({
      incoming_requests: incomingRes.rows,
      friends: friendsRes.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Nie udało się pobrać listy znajomych.' });
  }
};

exports.sendFriendRequest = async (req, res) => {
  const currentUserId = req.user.userId;
  const { email } = req.body;

  if (!email || !email.trim()) {
    return res.status(400).json({ error: 'Podaj adres e-mail znajomego.' });
  }

  const normalizedEmail = email.trim().toLowerCase();

  try {
    const targetRes = await pool.query(
      'SELECT id, full_name FROM users WHERE email = $1',
      [normalizedEmail]
    );

    if (targetRes.rows.length === 0) {
      return res.status(404).json({ error: 'Nie znaleziono użytkownika o podanym adresie e-mail.' });
    }

    const targetUser = targetRes.rows[0];
    if (targetUser.id === currentUserId) {
      return res.status(400).json({ error: 'Nie możesz zaprosić samego siebie.' });
    }

    const existing = await pool.query(
      `SELECT id, status FROM friendships
       WHERE (user_id = $1 AND friend_id = $2)
          OR (user_id = $2 AND friend_id = $1)`,
      [currentUserId, targetUser.id]
    );

    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Zaproszenie już istnieje lub jesteście już znajomymi.' });
    }

    await pool.query(
      `INSERT INTO friendships (user_id, friend_id, status)
       VALUES ($1, $2, 'pending')`,
      [currentUserId, targetUser.id]
    );

    res.status(201).json({ message: `Wysłano zaproszenie do ${targetUser.full_name}.` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Nie udało się wysłać zaproszenia.' });
  }
};

exports.respondToFriendRequest = async (req, res) => {
  const currentUserId = req.user.userId;
  const { id } = req.params;
  const { action } = req.body; // 'accept' lub 'reject'

  if (action !== 'accept' && action !== 'reject') {
    return res.status(400).json({ error: 'Dozwolone akcje to accept lub reject.' });
  }

  try {
    const check = await pool.query(
      `SELECT id FROM friendships
       WHERE id = $1 AND friend_id = $2 AND status = 'pending'`,
      [id, currentUserId]
    );

    if (check.rows.length === 0) {
      return res.status(404).json({ error: 'Zaproszenie nie istnieje lub zostało już obsłużone.' });
    }

    if (action === 'accept') {
      await pool.query("UPDATE friendships SET status = 'accepted' WHERE id = $1", [id]);
      return res.status(200).json({ message: 'Zaakceptowano zaproszenie.' });
    }

    await pool.query('DELETE FROM friendships WHERE id = $1', [id]);
    res.status(200).json({ message: 'Odrzucono zaproszenie.' });
  } catch (err) {
    if (err.code === '22P02') {
      return res.status(400).json({ error: 'Nieprawidłowy identyfikator zaproszenia.' });
    }
    console.error(err);
    res.status(500).json({ error: 'Nie udało się zaktualizować zaproszenia.' });
  }
};
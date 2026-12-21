const pool = require('../config/db');
const { validateMeetingInput } = require('../utils/meetingValidation');
const { buildCandidatesForRange, rankProposedSlots } = require('../utils/schedulingEngine');

exports.getAllMeetings = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT m.id, m.day_label, m.month_label, m.title, m.details, m.group_name,
              m.location_choice, m.place_name, m.address, m.latitude, m.longitude,
              m.is_highlighted,
              COUNT(v.id)::int AS votes_count
       FROM meetings m
       LEFT JOIN meeting_votes v ON m.id = v.meeting_id
       GROUP BY m.id
       ORDER BY m.created_at DESC`
    );
    res.status(200).json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Nie udało się pobrać nadchodzących spotkań.' });
  }
};

exports.matchSlots = async (req, res) => {
  const { group_name, range_type } = req.body;
  const normalizedRange = range_type === 'week' ? 'week' : 'weekend';

  try {
    let totalMembers = 8;

    if (group_name && group_name.trim()) {
      const groupRes = await pool.query(
        'SELECT members_count FROM groups WHERE name = $1 LIMIT 1',
        [group_name.trim()]
      );
      if (groupRes.rows.length > 0) {
        totalMembers = Math.max(1, groupRes.rows[0].members_count);
      }
    }

    const candidates = buildCandidatesForRange(normalizedRange, totalMembers);
    const slots = rankProposedSlots(candidates, totalMembers);

    res.status(200).json({
      group_name: group_name || 'Grupa',
      range_type: normalizedRange,
      total_members: totalMembers,
      slots,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Nie udało się obliczyć wspólnych terminów.' });
  }
};

exports.createMeetingVote = async (req, res) => {
  const {
    day_label,
    month_label,
    slot_title,
    group_name,
    location_choice,
    place_name,
    address,
    latitude,
    longitude,
  } = req.body;

  const validation = validateMeetingInput({
    slot_title,
    group_name,
    location_choice,
    latitude,
    longitude,
  });

  if (!validation.isValid) {
    return res.status(400).json({ error: validation.error });
  }

  const displayPlace = (place_name && place_name.trim()) || location_choice.trim();
  const title = `Spotkanie: ${displayPlace}`;
  const details = address && address.trim()
    ? `${slot_title} · ${address.trim()}`
    : `${slot_title} · ${displayPlace}`;

  try {
    const result = await pool.query(
      `INSERT INTO meetings (
         day_label, month_label, title, details, group_name,
         location_choice, place_name, address, latitude, longitude, is_highlighted
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, true)
       RETURNING id, day_label, month_label, title, details, group_name,
                 location_choice, place_name, address, latitude, longitude, is_highlighted`,
      [
        day_label || '23',
        month_label || 'PAŹ',
        title,
        details,
        group_name.trim(),
        location_choice.trim(),
        displayPlace,
        address ? address.trim() : null,
        latitude ?? null,
        longitude ?? null,
      ]
    );

    const createdMeeting = result.rows[0];
    let votesCount = 0;

    if (req.user && req.user.userId) {
      await pool.query(
        'INSERT INTO meeting_votes (meeting_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [createdMeeting.id, req.user.userId]
      );
      votesCount = 1;
    }

    await pool.query(
      'UPDATE groups SET next_meeting = $1 WHERE name = $2',
      [`${slot_title} · ${displayPlace}`, group_name.trim()]
    );

    res.status(201).json({ ...createdMeeting, votes_count: votesCount });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Nie udało się zapisać głosu i spotkania w bazie danych.' });
  }
};

exports.voteForMeeting = async (req, res) => {
  const meetingId = Number(req.params.id);

  if (!Number.isInteger(meetingId) || meetingId <= 0) {
    return res.status(400).json({ error: 'Nieprawidłowy identyfikator spotkania.' });
  }

  try {
    const existing = await pool.query('SELECT id FROM meetings WHERE id = $1', [meetingId]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Spotkanie nie istnieje.' });
    }

    await pool.query(
      'INSERT INTO meeting_votes (meeting_id, user_id) VALUES ($1, $2) ON CONFLICT (meeting_id, user_id) DO NOTHING',
      [meetingId, req.user.userId]
    );

    const countRes = await pool.query(
      'SELECT COUNT(*)::int AS votes_count FROM meeting_votes WHERE meeting_id = $1',
      [meetingId]
    );

    res.status(200).json({
      meeting_id: meetingId,
      votes_count: countRes.rows[0].votes_count,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Nie udało się zapisać głosu.' });
  }
};

exports.deleteMeeting = async (req, res) => {
  const meetingId = Number(req.params.id);

  if (!Number.isInteger(meetingId) || meetingId <= 0) {
    return res.status(400).json({ error: 'Nieprawidłowy identyfikator spotkania.' });
  }

  try {
    const deleted = await pool.query(
      'DELETE FROM meetings WHERE id = $1 RETURNING id, group_name',
      [meetingId]
    );

    if (deleted.rows.length === 0) {
      return res.status(404).json({ error: 'Spotkanie nie istnieje.' });
    }

    const { group_name: groupName } = deleted.rows[0];

    // Odświeżenie podsumowania najbliższego spotkania w grupie
    const latestRes = await pool.query(
      `SELECT details FROM meetings
       WHERE group_name = $1
       ORDER BY created_at DESC
       LIMIT 1`,
      [groupName]
    );

    const nextMeetingLabel = latestRes.rows.length > 0
      ? latestRes.rows[0].details
      : 'Brak zaplanowanych spotkań';

    await pool.query('UPDATE groups SET next_meeting = $1 WHERE name = $2', [
      nextMeetingLabel,
      groupName,
    ]);

    return res.status(200).json({
      message: 'Spotkanie zostało usunięte.',
      deleted_id: meetingId,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Nie udało się usunąć spotkania.' });
  }
};
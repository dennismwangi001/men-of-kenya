'use strict';

const express = require('express');
const { db } = require('../db');
const { requireAuth } = require('../auth');
const { safeUser } = require('../util');
const { notify } = require('../notify');

const router = express.Router();

const EVENT_SELECT = `
  SELECT e.*, u.full_name, u.county AS organiser_county, u.avatar_color, u.avatar_url, u.is_founding,
    (SELECT COUNT(*) FROM event_attendees ea WHERE ea.event_id = e.id) AS attendee_count,
    EXISTS(SELECT 1 FROM event_attendees ea2 WHERE ea2.event_id = e.id AND ea2.user_id = ?) AS going
  FROM events e
  JOIN users u ON u.id = e.created_by
`;

function serializeEvent(row, me) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    county: row.county,
    location: row.location,
    startsAt: row.starts_at,
    maxAttendees: row.max_attendees,
    cost: row.cost,
    status: row.status,
    attendeeCount: row.attendee_count,
    going: !!row.going,
    isMine: me ? row.created_by === me.id : false,
    isRecurring: !!row.is_recurring,
    recurrence: row.recurrence ? JSON.parse(row.recurrence) : null,
    organiser: { ...safeUser({ id: row.created_by, full_name: row.full_name, county: row.organiser_county, avatar_color: row.avatar_color, avatar_url: row.avatar_url, is_founding: row.is_founding, role: 'member', age_group: 'adult' }) }
  };
}

router.get('/', (req, res) => {
  const me = req.user;
  const { county, q, mine } = req.query;
  let where = ["e.status = 'published'"];
  const params = [me ? me.id : -1];
  if (county && county !== 'All') { where.push('e.county = ?'); params.push(county); }
  if (q) { where.push('(e.title LIKE ? OR e.description LIKE ?)'); params.push(`%${q}%`, `%${q}%`); }
  if (mine === 'true' && me) { where.push('e.created_by = ?'); params.push(me.id); }

  const rows = db.prepare(`${EVENT_SELECT} WHERE ${where.join(' AND ')} ORDER BY e.starts_at ASC`).all(...params);
  res.json({ events: rows.map((r) => serializeEvent(r, me)) });
});

router.get('/:id', (req, res) => {
  const me = req.user;
  const row = db.prepare(`${EVENT_SELECT} WHERE e.id = ?`).get(me ? me.id : -1, Number(req.params.id));
  if (!row) return res.status(404).json({ error: 'Event not found.' });
  const attendees = db.prepare(`
    SELECT u.full_name, u.county, u.avatar_color, u.avatar_url, u.is_founding FROM event_attendees ea
    JOIN users u ON u.id = ea.user_id WHERE ea.event_id = ?
  `).all(Number(req.params.id));
  res.json({ event: serializeEvent(row, me), attendees: attendees.map(safeUser) });
});

router.post('/', requireAuth, (req, res) => {
  const { title, description, county, location, startsAt, maxAttendees, cost, isRecurring, recurrence } = req.body || {};
  if (!title || !startsAt) return res.status(400).json({ error: 'Title and start date/time are required.' });

  const info = db.prepare(`
    INSERT INTO events (title, description, county, location, starts_at, max_attendees, cost, created_by, is_recurring, recurrence)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    String(title).trim().slice(0, 140),
    (description || '').slice(0, 3000),
    county || req.user.county || '',
    location || '',
    startsAt,
    Number(maxAttendees) || 0,
    cost || 'Free',
    req.user.id,
    isRecurring ? 1 : 0,
    recurrence ? JSON.stringify(recurrence) : null
  );
  const row = db.prepare(`${EVENT_SELECT} WHERE e.id = ?`).get(req.user.id, info.lastInsertRowid);
  res.status(201).json({ event: serializeEvent(row, req.user) });
});

router.post('/:id/attend', requireAuth, (req, res) => {
  const eventId = Number(req.params.id);
  const event = db.prepare("SELECT * FROM events WHERE id = ? AND status = 'published'").get(eventId);
  if (!event) return res.status(404).json({ error: 'Event not found.' });

  const existing = db.prepare('SELECT 1 FROM event_attendees WHERE event_id = ? AND user_id = ?').get(eventId, req.user.id);
  if (existing) {
    db.prepare('DELETE FROM event_attendees WHERE event_id = ? AND user_id = ?').run(eventId, req.user.id);
  } else {
    if (event.max_attendees > 0) {
      const count = db.prepare('SELECT COUNT(*) AS n FROM event_attendees WHERE event_id = ?').get(eventId).n;
      if (count >= event.max_attendees) return res.status(400).json({ error: 'This event is full.' });
    }
    db.prepare('INSERT INTO event_attendees (event_id, user_id) VALUES (?, ?)').run(eventId, req.user.id);
    notify({
      userId: event.created_by,
      type: 'event',
      actorId: req.user.id,
      targetType: 'event',
      targetId: eventId,
      text: `Someone is coming to your meetup: ${event.title}.`
    });
  }
  const count = db.prepare('SELECT COUNT(*) AS n FROM event_attendees WHERE event_id = ?').get(eventId).n;
  res.json({ going: !existing, attendeeCount: count });
});

router.delete('/:id', requireAuth, (req, res) => {
  const row = db.prepare('SELECT * FROM events WHERE id = ?').get(Number(req.params.id));
  if (!row) return res.status(404).json({ error: 'Event not found.' });
  const isStaff = req.user.role === 'admin' || req.user.role === 'moderator';
  if (row.created_by !== req.user.id && !isStaff) {
    return res.status(403).json({ error: 'You can only cancel your own events.' });
  }
  db.prepare("UPDATE events SET status = 'cancelled' WHERE id = ?").run(row.id);
  res.json({ ok: true });
});

module.exports = { router };
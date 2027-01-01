'use strict';

const express = require('express');
const { db } = require('../db');
const { requireAuth, requireStaff } = require('../auth');
const { COUNTIES, SUB_REGIONS } = require('../counties');
const { safeUser } = require('../util');

const router = express.Router();

const PAGE_SIZE = 60;

// Only allow the rooms the app offers: the general room, one per county and one
// per sub-county area. This stops arbitrary room names being created.
function roomLabel(room) {
  if (room === 'general') return 'General community chat';

  let m = /^county:(.+)$/.exec(room);
  if (m && COUNTIES.includes(m[1])) return `${m[1]} County chat`;

  m = /^area:(.+)\|(.+)$/.exec(room);
  if (m && (SUB_REGIONS[m[1]] || []).includes(m[2])) return `${m[2]} · ${m[1]}`;

  return null;
}

const MESSAGE_SELECT = `
  SELECT m.id, m.content, m.created_at, m.user_id,
         u.full_name, u.county, u.age_group, u.avatar_color, u.avatar_url,
         u.role, u.is_demo, u.is_founding
  FROM messages m
  JOIN users u ON u.id = m.user_id
`;

function serializeMessage(row, me) {
  return {
    id: row.id,
    content: row.content,
    createdAt: row.created_at,
    isMine: me ? row.user_id === me.id : false,
    author: safeUser(row)
  };
}

// Fetch a room's messages. Pass ?after=<id> to poll for just the new ones.
router.get('/messages', requireAuth, (req, res) => {
  const room = String(req.query.room || 'general');
  const label = roomLabel(room);
  if (!label) return res.status(400).json({ error: 'Unknown chat room.' });

  const after = Number(req.query.after) || 0;
  let rows;

  if (after > 0) {
    rows = db.prepare(`${MESSAGE_SELECT}
      WHERE m.room = ? AND m.status = 'visible' AND m.id > ?
      ORDER BY m.id ASC LIMIT 200`).all(room, after);
  } else {
    // Grab the newest page, then flip back to chronological order for display.
    rows = db.prepare(`${MESSAGE_SELECT}
      WHERE m.room = ? AND m.status = 'visible'
      ORDER BY m.id DESC LIMIT ?`).all(room, PAGE_SIZE);
    rows.reverse();
  }

  res.json({ room, label, messages: rows.map((r) => serializeMessage(r, req.user)) });
});

router.post('/messages', requireAuth, (req, res) => {
  const body = req.body || {};
  const room = String(body.room || 'general');
  if (!roomLabel(room)) return res.status(400).json({ error: 'Unknown chat room.' });

  const text = String(body.content || '').trim().slice(0, 1000);
  if (!text) return res.status(400).json({ error: 'Write a message first.' });

  const info = db.prepare('INSERT INTO messages (room, user_id, content) VALUES (?, ?, ?)')
    .run(room, req.user.id, text);

  const row = db.prepare(`${MESSAGE_SELECT} WHERE m.id = ?`).get(info.lastInsertRowid);
  res.status(201).json({ message: serializeMessage(row, req.user) });
});

// Moderators can pull a message out of a room.
router.delete('/messages/:id', requireStaff, (req, res) => {
  const m = db.prepare('SELECT id FROM messages WHERE id = ?').get(Number(req.params.id));
  if (!m) return res.status(404).json({ error: 'Message not found.' });
  db.prepare("UPDATE messages SET status = 'removed' WHERE id = ?").run(m.id);
  res.json({ ok: true });
});

module.exports = { router };

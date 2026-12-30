'use strict';

const express = require('express');
const { db } = require('../db');
const { requireAuth } = require('../auth');

const router = express.Router();

// Shape one row for the client.
function serialize(row) {
  return {
    id: row.id,
    type: row.type,
    text: row.text,
    targetType: row.target_type,
    targetId: row.target_id,
    read: !!row.read_at,
    createdAt: row.created_at
  };
}

// GET /api/notifications — the signed-in member's notifications, newest first.
router.get('/', requireAuth, (req, res) => {
  const rows = db.prepare(`
    SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 50
  `).all(req.user.id);
  const unread = db.prepare(
    'SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read_at IS NULL'
  ).get(req.user.id).n;
  res.json({ notifications: rows.map(serialize), unread });
});

// GET /api/notifications/unread — lightweight count for the nav badge.
router.get('/unread', requireAuth, (req, res) => {
  const unread = db.prepare(
    'SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read_at IS NULL'
  ).get(req.user.id).n;
  res.json({ unread });
});

// POST /api/notifications/read — mark everything as read.
router.post('/read', requireAuth, (req, res) => {
  db.prepare("UPDATE notifications SET read_at = datetime('now') WHERE user_id = ? AND read_at IS NULL")
    .run(req.user.id);
  res.json({ ok: true });
});

module.exports = { router };

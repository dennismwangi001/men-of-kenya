'use strict';

const express = require('express');
const { db } = require('../db');
const { requireAuth } = require('../auth');

const router = express.Router();

const VALID_TYPES = ['post', 'comment', 'user', 'event', 'opportunity'];

router.post('/', requireAuth, (req, res) => {
  const { targetType, targetId, reason, details } = req.body || {};
  if (!VALID_TYPES.includes(targetType)) return res.status(400).json({ error: 'Invalid report target.' });
  if (!targetId) return res.status(400).json({ error: 'Missing target.' });
  if (!reason || !reason.trim()) return res.status(400).json({ error: 'Please choose a reason.' });

  db.prepare(`
    INSERT INTO reports (reporter_id, target_type, target_id, reason, details)
    VALUES (?, ?, ?, ?, ?)
  `).run(req.user.id, targetType, Number(targetId), String(reason).trim().slice(0, 200), (details || '').slice(0, 2000));

  res.status(201).json({ ok: true, message: 'Thank you. A moderator will review this report.' });
});

router.get('/mine', requireAuth, (req, res) => {
  const rows = db.prepare(
    'SELECT id, target_type, target_id, reason, status, created_at FROM reports WHERE reporter_id = ? ORDER BY created_at DESC'
  ).all(req.user.id);
  res.json({ reports: rows });
});

module.exports = { router };

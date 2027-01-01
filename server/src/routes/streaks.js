'use strict';

const express = require('express');
const { requireAuth } = require('../auth');
const { db } = require('../db');

const router = express.Router();

// All routes require authentication
router.use(requireAuth);

// GET /api/streaks/me — get current user's streak
router.get('/me', (req, res) => {
  const streak = db.prepare(`
    SELECT current_streak, longest_streak, last_check_in
    FROM user_streaks WHERE user_id = ?
  `).get(req.user.id);

  if (!streak) {
    return res.json({
      current_streak: 0,
      longest_streak: 0,
      last_check_in: null,
      can_check_in: true
    });
  }

  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const canCheckIn = streak.last_check_in !== today;

  res.json({
    ...streak,
    can_check_in: canCheckIn
  });
});

// POST /api/streaks/check-in — daily check-in
router.post('/check-in', (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

  const existing = db.prepare('SELECT * FROM user_streaks WHERE user_id = ?').get(req.user.id);

  if (existing && existing.last_check_in === today) {
    return res.status(400).json({ error: 'Already checked in today' });
  }

  let currentStreak = 1;
  let longestStreak = 1;

  if (existing) {
    if (existing.last_check_in === yesterday) {
      currentStreak = existing.current_streak + 1;
    } else {
      currentStreak = 1; // streak broken
    }
    longestStreak = Math.max(existing.longest_streak, currentStreak);
    db.prepare(`
      UPDATE user_streaks
      SET current_streak = ?, longest_streak = ?, last_check_in = ?, updated_at = datetime('now')
      WHERE user_id = ?
    `).run(currentStreak, longestStreak, today, req.user.id);
  } else {
    db.prepare(`
      INSERT INTO user_streaks (user_id, current_streak, longest_streak, last_check_in)
      VALUES (?, ?, ?, ?)
    `).run(req.user.id, 1, 1, today);
  }

  res.json({
    current_streak: currentStreak,
    longest_streak: longestStreak,
    last_check_in: today,
    can_check_in: false
  });
});

module.exports = { router };
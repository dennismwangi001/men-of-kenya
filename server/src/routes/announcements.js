'use strict';

const express = require('express');
const router = express.Router();
const { db } = require('../db');

// GET /api/announcements — get announcements for a group (e.g. Football circle)
// Query: ?group_id=<id> — optional, returns all if omitted
router.get('/', async (req, res) => {
  try {
    const groupId = req.query.group_id;
    let rows;
    if (groupId) {
      rows = db.prepare(`
        SELECT a.id, a.title, a.content, a.is_pinned, a.created_at,
               u.full_name AS posted_by_name, u.avatar_url AS posted_by_avatar
        FROM announcements a
        JOIN users u ON a.posted_by = u.id
        WHERE a.group_id = ?
        ORDER BY a.is_pinned DESC, a.created_at DESC
      `).all(groupId);
    } else {
      rows = db.prepare(`
        SELECT a.id, a.title, a.content, a.is_pinned, a.created_at,
               u.full_name AS posted_by_name, u.avatar_url AS posted_by_avatar
        FROM announcements a
        JOIN users u ON a.posted_by = u.id
        ORDER BY a.is_pinned DESC, a.created_at DESC
      `).all();
    }
    res.json({ announcements: rows });
  } catch (e) {
    console.error('[announcements] error:', e.message);
    res.status(500).json({ error: 'Failed to fetch announcements' });
  }
});

// POST /api/announcements — create a new announcement (staff/moderator only)
// Body: { group_id, title, content, is_pinned?: boolean }
router.post('/', async (req, res) => {
  try {
    const { group_id, title, content, is_pinned } = req.body;
    if (!group_id || !title || !content) {
      return res.status(400).json({ error: 'group_id, title, content required' });
    }
    // Default is_pinned to false if not provided
    const pinned = is_pinned ? 1 : 0;
    const result = db.prepare(`
      INSERT INTO announcements (group_id, posted_by, title, content, is_pinned, created_at)
      VALUES (?, ?, ?, ?, ?, datetime('now'))
    `).run(req.user.id, group_id, title, content, pinned);
    res.json({ 
      success: true, 
      announcement_id: result.lastChanges,
      message: 'Announcement created'
    });
  } catch (e) {
    console.error('[announcements] create error:', e.message);
    res.status(500).json({ error: 'Failed to create announcement' });
  }
});

// PUT /api/announcements/:id/pin — toggle pin status (staff only)
router.put('/:id/pin', async (req, res) => {
  try {
    const { id } = req.params;
    const result = db.prepare(
      'UPDATE announcements SET is_pinned = NOT is_pinned WHERE id = ?'
    ).run(id);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Announcement not found' });
    }
    res.json({ 
      success: true, 
      is_pinned: result.changes > 0,
      message: 'Pin status toggled'
    });
  } catch (e) {
    console.error('[announcements] pin toggle error:', e.message);
    res.status(500).json({ error: 'Failed to toggle pin status' });
  }
});

module.exports = { router };
'use strict';

const express = require('express');
const { db } = require('../db');
const { requireStaff } = require('../auth');
const { publicUser } = require('../auth');
const { displayAuthor } = require('../util');

const router = express.Router();
router.use(requireStaff);

router.get('/stats', (_req, res) => {
  const one = (sql) => db.prepare(sql).get().n;
  res.json({
    members: one("SELECT COUNT(*) AS n FROM users WHERE status = 'active'"),
    posts: one("SELECT COUNT(*) AS n FROM posts WHERE status = 'visible'"),
    groups: one('SELECT COUNT(*) AS n FROM groups'),
    events: one("SELECT COUNT(*) AS n FROM events WHERE status = 'published'"),
    openReports: one("SELECT COUNT(*) AS n FROM reports WHERE status = 'open'"),
    verifiedEmails: one("SELECT COUNT(*) AS n FROM users WHERE email_verified = 1 AND is_demo = 0")
  });
});

router.get('/reports', (req, res) => {
  const { status } = req.query;
  const where = status && status !== 'all' ? 'WHERE r.status = ?' : '';
  const params = status && status !== 'all' ? [status] : [];
  const rows = db.prepare(`
    SELECT r.*, u.full_name AS reporter_name
    FROM reports r LEFT JOIN users u ON u.id = r.reporter_id
    ${where}
    ORDER BY CASE r.status WHEN 'open' THEN 0 WHEN 'reviewing' THEN 1 ELSE 2 END, r.created_at DESC
  `).all(...params);

  const enriched = rows.map((r) => ({ ...r, preview: previewFor(r.target_type, r.target_id) }));
  res.json({ reports: enriched });
});

function previewFor(type, id) {
  try {
    if (type === 'post') {
      const p = db.prepare('SELECT p.id, p.content, p.is_anonymous, p.user_id, u.full_name FROM posts p JOIN users u ON u.id = p.user_id WHERE p.id = ?').get(id);
      if (!p) return null;
      return { id: p.id, label: p.is_anonymous ? `Post by ${p.full_name} (anonymous)` : `Post by ${p.full_name}`, content: p.content.slice(0, 220) };
    }
    if (type === 'comment') {
      const c = db.prepare('SELECT c.id, c.content, c.user_id, u.full_name FROM comments c JOIN users u ON u.id = c.user_id WHERE c.id = ?').get(id);
      if (!c) return null;
      return { id: c.id, label: `Comment by ${c.full_name}`, content: c.content.slice(0, 220) };
    }
    if (type === 'user') {
      const u = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
      if (!u) return null;
      return { id: u.id, label: `Member: ${u.full_name}`, content: `${u.county} \u00b7 ${u.age_group} \u00b7 ${u.status}` };
    }
    if (type === 'event') {
      const e = db.prepare('SELECT * FROM events WHERE id = ?').get(id);
      if (!e) return null;
      return { id: e.id, label: `Event: ${e.title}`, content: `${e.county} \u00b7 ${e.starts_at}` };
    }
    if (type === 'opportunity') {
      const o = db.prepare('SELECT o.*, u.full_name FROM opportunities o JOIN users u ON u.id = o.user_id WHERE o.id = ?').get(id);
      if (!o) return null;
      return { id: o.id, label: `Opportunity: ${o.title}`, content: `${o.county} \u00b7 posted by ${o.full_name} \u00b7 ${o.description.slice(0, 180)}` };
    }
  } catch { /* ignore */ }
  return null;
}

router.patch('/reports/:id', (req, res) => {
  const { status, resolution, action } = req.body || {};
  const report = db.prepare('SELECT * FROM reports WHERE id = ?').get(Number(req.params.id));
  if (!report) return res.status(404).json({ error: 'Report not found.' });

  // Optional enforcement action against the target.
  if (action === 'hide') {
    if (report.target_type === 'post') db.prepare("UPDATE posts SET status = 'hidden' WHERE id = ?").run(report.target_id);
    if (report.target_type === 'comment') db.prepare("UPDATE comments SET status = 'hidden' WHERE id = ?").run(report.target_id);
  }
  if (action === 'remove') {
    if (report.target_type === 'post') db.prepare("UPDATE posts SET status = 'removed' WHERE id = ?").run(report.target_id);
    if (report.target_type === 'comment') db.prepare("UPDATE comments SET status = 'removed' WHERE id = ?").run(report.target_id);
  }
  if (action === 'warn' || action === 'suspend' || action === 'ban') {
    let userId = null;
    if (report.target_type === 'user') userId = report.target_id;
    if (report.target_type === 'post') userId = db.prepare('SELECT user_id FROM posts WHERE id = ?').get(report.target_id)?.user_id;
    if (report.target_type === 'comment') userId = db.prepare('SELECT user_id FROM comments WHERE id = ?').get(report.target_id)?.user_id;
    if (userId) {
      const newStatus = action === 'suspend' ? 'suspended' : action === 'ban' ? 'banned' : 'active';
      db.prepare('UPDATE users SET status = ? WHERE id = ?').run(newStatus, userId);
    }
  }

  const newStatus = ['open', 'reviewing', 'resolved', 'dismissed'].includes(status)
    ? status
    : (action && action !== 'none' ? 'resolved' : 'reviewing');

  db.prepare('UPDATE reports SET status = ?, resolution = ?, handled_by = ? WHERE id = ?')
    .run(newStatus, (resolution || (action ? `Action: ${action}` : '')).slice(0, 500), req.user.id, report.id);

  res.json({ ok: true });
});

router.get('/users', (req, res) => {
  const { q } = req.query;
  const where = q ? 'WHERE full_name LIKE ? OR email LIKE ?' : '';
  const params = q ? [`%${q}%`, `%${q}%`] : [];
  const rows = db.prepare(`SELECT * FROM users ${where} ORDER BY created_at DESC LIMIT 200`).all(...params);
  res.json({ users: rows.map(publicUser) });
});

router.patch('/users/:id', (req, res) => {
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(req.params.id));
  if (!target) return res.status(404).json({ error: 'User not found.' });
  const { role, status } = req.body || {};
  if (target.id === req.user.id && ((role && role !== req.user.role) || (status && status !== 'active'))) {
    return res.status(400).json({ error: 'You cannot change your own role or status.' });
  }
  if (role && ['member', 'moderator', 'admin'].includes(role) && req.user.role === 'admin') {
    db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, target.id);
  }
  if (status && ['active', 'suspended', 'banned'].includes(status)) {
    db.prepare('UPDATE users SET status = ? WHERE id = ?').run(status, target.id);
  }
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(target.id);
  res.json({ user: publicUser(row) });
});

module.exports = { router };

'use strict';

const express = require('express');
const { db } = require('../db');
const { requireStaff } = require('../auth');
const { publicUser } = require('../auth');
const { displayAuthor } = require('../util');
const { notify } = require('../notify');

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

/* ======================================================================
 *  Circles — staff can create, edit and delete circles from the panel.
 * ==================================================================== */

const GROUP_ADMIN_SELECT = `
  SELECT g.*,
    (SELECT COUNT(*) FROM group_members gm WHERE gm.group_id = g.id) AS member_count,
    (SELECT COUNT(*) FROM posts p WHERE p.group_id = g.id AND p.status = 'visible') AS post_count
  FROM groups g
`;

function serializeAdminGroup(row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    county: row.county,
    interest: row.interest,
    audience: row.audience,
    minAge: row.min_age,
    memberCount: row.member_count,
    postCount: row.post_count,
    createdAt: row.created_at
  };
}

router.get('/groups', (_req, res) => {
  const rows = db.prepare(`${GROUP_ADMIN_SELECT} ORDER BY g.id ASC`).all();
  res.json({ groups: rows.map(serializeAdminGroup) });
});

router.post('/groups', (req, res) => {
  const { name, description, county, interest, audience, minAge } = req.body || {};
  if (!name || !name.trim()) return res.status(400).json({ error: 'Give the circle a name.' });

  const info = db.prepare(`
    INSERT INTO groups (name, description, county, interest, audience, min_age, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    String(name).trim().slice(0, 120),
    String(description || '').slice(0, 1000),
    String(county || 'National').slice(0, 60),
    String(interest || 'General').slice(0, 60),
    ['all', 'young', 'adult'].includes(audience) ? audience : 'all',
    Math.max(18, Number(minAge) || 18),
    req.user.id
  );

  const row = db.prepare(`${GROUP_ADMIN_SELECT} WHERE g.id = ?`).get(info.lastInsertRowid);
  res.status(201).json({ group: serializeAdminGroup(row) });
});

router.patch('/groups/:id', (req, res) => {
  const g = db.prepare('SELECT * FROM groups WHERE id = ?').get(Number(req.params.id));
  if (!g) return res.status(404).json({ error: 'Circle not found.' });
  const { name, description, county, interest, audience, minAge } = req.body || {};

  db.prepare(`
    UPDATE groups SET name = ?, description = ?, county = ?, interest = ?, audience = ?, min_age = ?
    WHERE id = ?
  `).run(
    name && name.trim() ? String(name).trim().slice(0, 120) : g.name,
    description === undefined ? g.description : String(description).slice(0, 1000),
    county ? String(county).slice(0, 60) : g.county,
    interest ? String(interest).slice(0, 60) : g.interest,
    ['all', 'young', 'adult'].includes(audience) ? audience : g.audience,
    Number(minAge) >= 18 ? Number(minAge) : g.min_age,
    g.id
  );

  const row = db.prepare(`${GROUP_ADMIN_SELECT} WHERE g.id = ?`).get(g.id);
  res.json({ group: serializeAdminGroup(row) });
});

router.delete('/groups/:id', (req, res) => {
  const g = db.prepare('SELECT * FROM groups WHERE id = ?').get(Number(req.params.id));
  if (!g) return res.status(404).json({ error: 'Circle not found.' });
  // Clean up by hand so this is safe even when foreign keys are off (Turso default).
  db.prepare('DELETE FROM group_members WHERE group_id = ?').run(g.id);
  db.prepare('UPDATE posts SET group_id = NULL WHERE group_id = ?').run(g.id);
  db.prepare('DELETE FROM groups WHERE id = ?').run(g.id);
  res.json({ ok: true });
});

/* ======================================================================
 *  Meetups (events) — staff can create, edit, cancel and delete.
 * ==================================================================== */

function serializeAdminEvent(row) {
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
    creatorName: row.creator_name || '',
    attendeeCount: row.attendee_count,
    createdAt: row.created_at
  };
}

const EVENT_ADMIN_SELECT = `
  SELECT e.*, u.full_name AS creator_name,
    (SELECT COUNT(*) FROM event_attendees a WHERE a.event_id = e.id) AS attendee_count
  FROM events e LEFT JOIN users u ON u.id = e.created_by
`;

router.get('/events', (_req, res) => {
  const rows = db.prepare(`${EVENT_ADMIN_SELECT} ORDER BY e.starts_at DESC`).all();
  res.json({ events: rows.map(serializeAdminEvent) });
});

router.post('/events', (req, res) => {
  const { title, description, county, location, startsAt, maxAttendees, cost } = req.body || {};
  if (!title || !title.trim()) return res.status(400).json({ error: 'Give the meetup a title.' });
  if (!startsAt) return res.status(400).json({ error: 'Pick a date and time.' });

  const info = db.prepare(`
    INSERT INTO events (title, description, county, location, starts_at, max_attendees, cost, created_by, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'published')
  `).run(
    String(title).trim().slice(0, 140),
    String(description || '').slice(0, 1500),
    String(county || 'National').slice(0, 60),
    String(location || '').slice(0, 140),
    String(startsAt).slice(0, 30),
    Math.max(0, Number(maxAttendees) || 0),
    String(cost || 'Free').slice(0, 40),
    req.user.id
  );

  const row = db.prepare(`${EVENT_ADMIN_SELECT} WHERE e.id = ?`).get(info.lastInsertRowid);
  res.status(201).json({ event: serializeAdminEvent(row) });
});

router.patch('/events/:id', (req, res) => {
  const e = db.prepare('SELECT * FROM events WHERE id = ?').get(Number(req.params.id));
  if (!e) return res.status(404).json({ error: 'Meetup not found.' });
  const { title, description, county, location, startsAt, maxAttendees, cost, status } = req.body || {};

  db.prepare(`
    UPDATE events SET title = ?, description = ?, county = ?, location = ?, starts_at = ?,
      max_attendees = ?, cost = ?, status = ?
    WHERE id = ?
  `).run(
    title && title.trim() ? String(title).trim().slice(0, 140) : e.title,
    description === undefined ? e.description : String(description).slice(0, 1500),
    county ? String(county).slice(0, 60) : e.county,
    location === undefined ? e.location : String(location).slice(0, 140),
    startsAt ? String(startsAt).slice(0, 30) : e.starts_at,
    maxAttendees === undefined ? e.max_attendees : Math.max(0, Number(maxAttendees) || 0),
    cost ? String(cost).slice(0, 40) : e.cost,
    ['published', 'cancelled'].includes(status) ? status : e.status,
    e.id
  );

  const row = db.prepare(`${EVENT_ADMIN_SELECT} WHERE e.id = ?`).get(e.id);
  res.json({ event: serializeAdminEvent(row) });
});

router.delete('/events/:id', (req, res) => {
  const e = db.prepare('SELECT * FROM events WHERE id = ?').get(Number(req.params.id));
  if (!e) return res.status(404).json({ error: 'Meetup not found.' });
  db.prepare('DELETE FROM event_attendees WHERE event_id = ?').run(e.id);
  db.prepare('DELETE FROM events WHERE id = ?').run(e.id);
  res.json({ ok: true });
});

/* ======================================================================
 *  Safety & wellness resources — staff can add or edit guidance.
 * ==================================================================== */

function serializeResource(r) {
  return {
    id: r.id,
    title: r.title,
    category: r.category,
    body: r.body,
    contact: r.contact,
    isCrisis: !!r.is_crisis
  };
}

router.get('/resources', (_req, res) => {
  const rows = db.prepare('SELECT * FROM resources ORDER BY is_crisis DESC, id ASC').all();
  res.json({ resources: rows.map(serializeResource) });
});

router.post('/resources', (req, res) => {
  const { title, category, body, contact, isCrisis } = req.body || {};
  if (!title || !title.trim()) return res.status(400).json({ error: 'Give the resource a title.' });

  const info = db.prepare(`
    INSERT INTO resources (title, category, body, contact, is_crisis) VALUES (?, ?, ?, ?, ?)
  `).run(
    String(title).trim().slice(0, 140),
    String(category || 'Wellness').slice(0, 60),
    String(body || '').slice(0, 4000),
    String(contact || '').slice(0, 300),
    isCrisis ? 1 : 0
  );

  const row = db.prepare('SELECT * FROM resources WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ resource: serializeResource(row) });
});

router.patch('/resources/:id', (req, res) => {
  const r = db.prepare('SELECT * FROM resources WHERE id = ?').get(Number(req.params.id));
  if (!r) return res.status(404).json({ error: 'Resource not found.' });
  const { title, category, body, contact, isCrisis } = req.body || {};

  db.prepare(`
    UPDATE resources SET title = ?, category = ?, body = ?, contact = ?, is_crisis = ? WHERE id = ?
  `).run(
    title && title.trim() ? String(title).trim().slice(0, 140) : r.title,
    category ? String(category).slice(0, 60) : r.category,
    body === undefined ? r.body : String(body).slice(0, 4000),
    contact === undefined ? r.contact : String(contact).slice(0, 300),
    isCrisis === undefined ? r.is_crisis : (isCrisis ? 1 : 0),
    r.id
  );

  const row = db.prepare('SELECT * FROM resources WHERE id = ?').get(r.id);
  res.json({ resource: serializeResource(row) });
});

router.delete('/resources/:id', (req, res) => {
  const r = db.prepare('SELECT * FROM resources WHERE id = ?').get(Number(req.params.id));
  if (!r) return res.status(404).json({ error: 'Resource not found.' });
  db.prepare('DELETE FROM resources WHERE id = ?').run(r.id);
  res.json({ ok: true });
});

/* ======================================================================
 *  Content — view and moderate any post without waiting for a report.
 * ==================================================================== */

router.get('/content', (req, res) => {
  const { status = 'visible', q } = req.query;
  const clauses = [];
  const params = [];
  if (status && status !== 'all') { clauses.push('p.status = ?'); params.push(status); }
  if (q) { clauses.push('(p.content LIKE ? OR u.full_name LIKE ?)'); params.push(`%${q}%`, `%${q}%`); }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';

  const rows = db.prepare(`
    SELECT p.id, p.content, p.category, p.status, p.is_anonymous, p.created_at,
      u.full_name, g.name AS group_name
    FROM posts p
    JOIN users u ON u.id = p.user_id
    LEFT JOIN groups g ON g.id = p.group_id
    ${where}
    ORDER BY p.created_at DESC
    LIMIT 200
  `).all(...params);

  res.json({
    posts: rows.map((r) => ({
      id: r.id,
      content: (r.content || '').slice(0, 400),
      category: r.category,
      status: r.status,
      isAnonymous: !!r.is_anonymous,
      createdAt: r.created_at,
      author: r.is_anonymous ? 'Anonymous' : r.full_name,
      groupName: r.group_name || ''
    }))
  });
});

router.patch('/content/posts/:id', (req, res) => {
  const { status } = req.body || {};
  if (!['visible', 'hidden', 'removed'].includes(status)) {
    return res.status(400).json({ error: 'Choose visible, hidden or removed.' });
  }
  const p = db.prepare('SELECT * FROM posts WHERE id = ?').get(Number(req.params.id));
  if (!p) return res.status(404).json({ error: 'Post not found.' });

  db.prepare('UPDATE posts SET status = ? WHERE id = ?').run(status, p.id);
  if (status !== 'visible') {
    notify({
      userId: p.user_id,
      type: 'moderation',
      actorId: req.user.id,
      targetType: 'post',
      targetId: p.id,
      text: status === 'removed'
        ? 'A moderator removed one of your posts for breaking the community guidelines.'
        : 'A moderator hid one of your posts for review.'
    });
  }
  res.json({ ok: true });
});

/* ======================================================================
 *  Announcements — broadcast one message to every active member.
 * ==================================================================== */

router.post('/announce', (req, res) => {
  const text = String((req.body || {}).message || '').trim();
  if (!text) return res.status(400).json({ error: 'Write an announcement first.' });
  const body = text.slice(0, 2000);

  const info = db.prepare(`
    INSERT INTO posts (user_id, group_id, content, category, is_anonymous, status)
    VALUES (?, NULL, ?, 'Announcement', 0, 'visible')
  `).run(req.user.id, body);
  const postId = Number(info.lastInsertRowid);

  // Notify real members (skip demo accounts and the sender).
  const audience = db.prepare(
    "SELECT id FROM users WHERE status = 'active' AND is_demo = 0 AND id != ?"
  ).all(req.user.id);
  for (const u of audience) {
    notify({
      userId: u.id,
      type: 'announcement',
      actorId: req.user.id,
      targetType: 'post',
      targetId: postId,
      text: body.slice(0, 120)
    });
  }

  res.status(201).json({ ok: true, postId, notified: audience.length });
});

module.exports = { router };

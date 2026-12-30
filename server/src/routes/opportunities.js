'use strict';

const express = require('express');
const { db } = require('../db');
const { requireAuth } = require('../auth');
const { notify } = require('../notify');

const router = express.Router();

const TYPES = ['job', 'gig', 'tender', 'partnership', 'mentorship_offer', 'mentorship_request'];

// The first "?" binds my_interest, so callers must pass the viewer id first.
const SELECT = `
  SELECT o.*,
    u.full_name    AS author_name,
    u.county       AS author_county,
    u.avatar_color AS author_color,
    u.avatar_url   AS author_avatar,
    u.age_group    AS author_age,
    u.is_demo      AS author_demo,
    u.is_founding  AS author_founding,
    (SELECT COUNT(*) FROM opportunity_interests oi WHERE oi.opportunity_id = o.id) AS interest_count,
    EXISTS(SELECT 1 FROM opportunity_interests oi2 WHERE oi2.opportunity_id = o.id AND oi2.user_id = ?) AS my_interest
  FROM opportunities o
  JOIN users u ON u.id = o.user_id
`;

function serialize(row, me) {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    description: row.description,
    county: row.county,
    contact: row.contact,
    isOpen: !!row.is_open,
    interestCount: row.interest_count,
    myInterest: !!row.my_interest,
    isMine: !!(me && me.id === row.user_id),
    createdAt: row.created_at,
    author: {
      id: row.user_id,
      fullName: row.author_name,
      county: row.author_county,
      avatarColor: row.author_color,
      avatarUrl: row.author_avatar || '',
      ageGroup: row.author_age,
      isDemo: !!row.author_demo,
      isFounding: !!row.author_founding
    }
  };
}

router.get('/', (req, res) => {
  const me = req.user;
  const { type = '', county = '', q = '', mine = '' } = req.query;

  let sql = `${SELECT} WHERE 1 = 1`;
  const params = [me ? me.id : -1];

  if (type && type !== 'All') { sql += ' AND o.type = ?'; params.push(type); }
  if (county && county !== 'All') {
    // "National" listings are shown to every county.
    sql += " AND (o.county = ? OR o.county = 'National')";
    params.push(county);
  }
  if (mine === 'true' && me) { sql += ' AND o.user_id = ?'; params.push(me.id); }
  sql += ' ORDER BY o.is_open DESC, o.created_at DESC, o.id DESC';

  let rows = db.prepare(sql).all(...params);
  if (q) {
    const needle = String(q).toLowerCase();
    rows = rows.filter((r) => `${r.title} ${r.description} ${r.author_name} ${r.county}`.toLowerCase().includes(needle));
  }
  res.json({ opportunities: rows.map((r) => serialize(r, me)) });
});

router.post('/', requireAuth, (req, res) => {
  const { type, title, description, county, contact } = req.body || {};
  if (!TYPES.includes(type)) return res.status(400).json({ error: 'Choose a valid type.' });
  if (!title || !title.trim()) return res.status(400).json({ error: 'Give your opportunity a title.' });

  const info = db.prepare(`
    INSERT INTO opportunities (user_id, type, title, description, county, contact)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    req.user.id,
    type,
    String(title).trim().slice(0, 140),
    (description || '').slice(0, 2000),
    county || 'National',
    (contact || '').slice(0, 160)
  );

  const row = db.prepare(`${SELECT} WHERE o.id = ?`).get(req.user.id, info.lastInsertRowid);
  res.status(201).json({ opportunity: serialize(row, req.user) });
});

router.post('/:id/interest', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const opp = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(id);
  if (!opp) return res.status(404).json({ error: 'Opportunity not found.' });

  const existing = db.prepare('SELECT 1 FROM opportunity_interests WHERE opportunity_id = ? AND user_id = ?').get(id, req.user.id);
  if (existing) {
    db.prepare('DELETE FROM opportunity_interests WHERE opportunity_id = ? AND user_id = ?').run(id, req.user.id);
  } else {
    db.prepare('INSERT INTO opportunity_interests (opportunity_id, user_id) VALUES (?, ?)').run(id, req.user.id);
    notify({
      userId: opp.user_id,
      type: 'opportunity',
      actorId: req.user.id,
      targetType: 'opportunity',
      targetId: id,
      text: `Someone is interested in your listing: ${opp.title}.`
    });
  }
  const count = db.prepare('SELECT COUNT(*) AS n FROM opportunity_interests WHERE opportunity_id = ?').get(id).n;
  res.json({ interested: !existing, interestCount: count });
});

router.patch('/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const opp = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(id);
  if (!opp) return res.status(404).json({ error: 'Opportunity not found.' });
  if (opp.user_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'You can only manage your own posts.' });
  }
  const open = req.body && req.body.isOpen ? 1 : 0;
  db.prepare('UPDATE opportunities SET is_open = ? WHERE id = ?').run(open, id);
  res.json({ ok: true, isOpen: !!open });
});

router.delete('/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const opp = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(id);
  if (!opp) return res.status(404).json({ error: 'Opportunity not found.' });
  if (opp.user_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'You can only remove your own posts.' });
  }
  db.prepare('DELETE FROM opportunities WHERE id = ?').run(id);
  res.json({ ok: true });
});

module.exports = { router };

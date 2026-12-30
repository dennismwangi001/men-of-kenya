'use strict';

const express = require('express');
const { db } = require('../db');
const { requireAuth } = require('../auth');
const { audienceAllowed } = require('../util');
const { notify } = require('../notify');

const router = express.Router();

const GROUP_SELECT = `
  SELECT g.*,
    (SELECT COUNT(*) FROM group_members gm WHERE gm.group_id = g.id) AS member_count,
    EXISTS(SELECT 1 FROM group_members gm2 WHERE gm2.group_id = g.id AND gm2.user_id = ?) AS is_member
  FROM groups g
`;

function serializeGroup(row, me) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    county: row.county,
    interest: row.interest,
    audience: row.audience,
    minAge: row.min_age,
    memberCount: row.member_count,
    isMember: !!row.is_member,
    createdAt: row.created_at
  };
}

router.get('/', (req, res) => {
  const me = req.user;
  const { query = '', interest, county } = req.query;
  let rows = db.prepare(`${GROUP_SELECT} ORDER BY member_count DESC, g.id ASC`)
    .all(me ? me.id : -1);

  rows = rows.filter((g) => (me ? audienceAllowed(me, g) : g.audience === 'all' && g.min_age <= 18));
  if (query) {
    const q = query.toLowerCase();
    rows = rows.filter((g) => (g.name + g.description + g.interest).toLowerCase().includes(q));
  }
  if (interest && interest !== 'All') rows = rows.filter((g) => g.interest === interest);
  if (county && county !== 'All') rows = rows.filter((g) => g.county === county);

  res.json({ groups: rows.map((g) => serializeGroup(g, me)) });
});

router.get('/:id', (req, res) => {
  const me = req.user;
  const row = db.prepare(`${GROUP_SELECT} WHERE g.id = ?`).get(me ? me.id : -1, Number(req.params.id));
  if (!row) return res.status(404).json({ error: 'Circle not found.' });
  if (me && !audienceAllowed(me, row)) {
    return res.status(403).json({ error: 'This circle is not available for your age group.' });
  }
  res.json({ group: serializeGroup(row, me) });
});

router.post('/', requireAuth, (req, res) => {
  const { name, description, county, interest, audience, minAge } = req.body || {};
  if (!name || !name.trim()) return res.status(400).json({ error: 'Give your circle a name.' });

  let aud = ['all', 'young', 'adult'].includes(audience) ? audience : 'all';
  if (req.user.age_group === 'young' && aud === 'adult') aud = 'young';

  const info = db.prepare(`
    INSERT INTO groups (name, description, county, interest, audience, min_age, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    String(name).trim().slice(0, 120),
    (description || '').slice(0, 1000),
    county || 'National',
    interest || 'General',
    aud,
    Number(minAge) || 18,
    req.user.id
  );

  db.prepare('INSERT OR IGNORE INTO group_members (group_id, user_id) VALUES (?, ?)')
    .run(info.lastInsertRowid, req.user.id);

  const row = db.prepare(`${GROUP_SELECT} WHERE g.id = ?`).get(req.user.id, info.lastInsertRowid);
  res.status(201).json({ group: serializeGroup(row, req.user) });
});

router.post('/:id/join', requireAuth, (req, res) => {
  const groupId = Number(req.params.id);
  const group = db.prepare('SELECT * FROM groups WHERE id = ?').get(groupId);
  if (!group) return res.status(404).json({ error: 'Circle not found.' });
  if (!audienceAllowed(req.user, group)) {
    return res.status(403).json({ error: 'This circle is not available for your age group.' });
  }
  const existing = db.prepare('SELECT 1 FROM group_members WHERE group_id = ? AND user_id = ?').get(groupId, req.user.id);
  if (existing) {
    db.prepare('DELETE FROM group_members WHERE group_id = ? AND user_id = ?').run(groupId, req.user.id);
  } else {
    db.prepare('INSERT INTO group_members (group_id, user_id) VALUES (?, ?)').run(groupId, req.user.id);
    notify({
      userId: group.created_by,
      type: 'circle',
      actorId: req.user.id,
      targetType: 'group',
      targetId: groupId,
      text: `Someone joined your circle: ${group.name}.`
    });
  }
  const count = db.prepare('SELECT COUNT(*) AS n FROM group_members WHERE group_id = ?').get(groupId).n;
  res.json({ joined: !existing, memberCount: count });
});

module.exports = { router };

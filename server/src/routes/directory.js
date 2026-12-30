'use strict';

const express = require('express');
const { db } = require('../db');

const router = express.Router();

// Directory visibility by age space. MoK is 18+, so young men and adults share
// the space; the map is kept for clarity and future segmentation.
const VISIBLE = {
  young: ['young', 'adult'],
  adult: ['young', 'adult']
};

function parseInterests(v) {
  try { return JSON.parse(v || '[]'); } catch { return []; }
}

router.get('/', (req, res) => {
  const me = req.user;
  const { county = '', interest = '', q = '', ageGroup = '' } = req.query;
  const level = me ? me.age_group : 'adult';
  const visible = VISIBLE[level] || VISIBLE.adult;
  const placeholders = visible.map(() => '?').join(',');

  let sql = `SELECT id, full_name, county, age_group, interests, bio, avatar_color, avatar_url, is_demo, is_founding, created_at
             FROM users
             WHERE status = 'active' AND age_group IN (${placeholders})`;
  const params = [...visible];
  if (me) { sql += ' AND id != ?'; params.push(me.id); }
  if (county && county !== 'All') { sql += ' AND county = ?'; params.push(county); }
  if (ageGroup && visible.includes(ageGroup)) { sql += ' AND age_group = ?'; params.push(ageGroup); }
  sql += ' ORDER BY is_demo ASC, id ASC';

  let rows = db.prepare(sql).all(...params);
  if (interest && interest !== 'All') {
    rows = rows.filter((r) => parseInterests(r.interests).includes(interest));
  }
  if (q) {
    const needle = String(q).toLowerCase();
    rows = rows.filter((r) => `${r.full_name} ${r.county} ${r.bio}`.toLowerCase().includes(needle));
  }

  // County presence map (all active members) — powers "Nairobi · 12 brothers".
  const totals = {};
  for (const c of db.prepare("SELECT county, COUNT(*) AS n FROM users WHERE status = 'active' AND county != '' GROUP BY county").all()) {
    totals[c.county] = c.n;
  }

  res.json({
    members: rows.map((r) => ({
      id: r.id,
      fullName: r.full_name,
      county: r.county,
      ageGroup: r.age_group,
      interests: parseInterests(r.interests),
      bio: r.bio,
      avatarColor: r.avatar_color,
      avatarUrl: r.avatar_url || '',
      isDemo: !!r.is_demo,
      isFounding: !!r.is_founding,
      joinedAt: r.created_at
    })),
    totals,
    total: rows.length
  });
});

module.exports = { router };

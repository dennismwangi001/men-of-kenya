'use strict';

const jwt = require('jsonwebtoken');
const { db } = require('./db');

const JWT_SECRET = process.env.MOK_JWT_SECRET || 'mok-dev-secret-change-me';
const TOKEN_TTL = '30d';

function signToken(user) {
  return jwt.sign({ uid: user.id, role: user.role }, JWT_SECRET, { expiresIn: TOKEN_TTL });
}

function publicUser(row) {
  if (!row) return null;
  let interests = [];
  try { interests = JSON.parse(row.interests || '[]'); } catch { interests = []; }
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    emailVerified: !!row.email_verified,
    county: row.county,
    subRegion: row.sub_region || '',
    ageGroup: row.age_group,
    interests,
    bio: row.bio,
    avatarColor: row.avatar_color,
    avatarUrl: row.avatar_url || '',
    role: row.role,
    status: row.status,
    isDemo: !!row.is_demo,
    isFounding: !!row.is_founding,
    createdAt: row.created_at
  };
}

// Attaches req.user when a valid token is present; never rejects.
function attachUser(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (token) {
    try {
      const payload = jwt.verify(token, JWT_SECRET);
      const row = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.uid);
      if (row && row.status === 'active') req.user = row;
    } catch { /* ignore invalid token */ }
  }
  next();
}

function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Please sign in to continue.' });
  next();
}

function requireStaff(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Please sign in to continue.' });
  if (req.user.role !== 'admin' && req.user.role !== 'moderator') {
    return res.status(403).json({ error: 'Moderator access required.' });
  }
  next();
}

module.exports = { signToken, publicUser, attachUser, requireAuth, requireStaff, JWT_SECRET };

'use strict';

const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { db } = require('../db');
const { signToken, publicUser, requireAuth, JWT_SECRET } = require('../auth');
const { sendEmail, isConfigured: emailConfigured } = require('../email');
const { COUNTIES } = require('../counties');

const router = express.Router();

// MoK is an adult men's space: 18+ only (young = 18-25, adult = 26+).
const AGE_GROUPS = ['young', 'adult'];
const COLORS = ['#0b6b3a', '#b45309', '#7c3aed', '#dc2626', '#0891b2', '#059669', '#1f6feb', '#334155'];

// Email is the free verification channel: we send a one-time code and, once
// confirmed, hand back a short-lived token proving the address is real.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmail(raw) {
  const email = String(raw || '').trim().toLowerCase();
  return EMAIL_RE.test(email) ? email : null;
}

const signEmailToken = (email) =>
  jwt.sign({ purpose: 'email', email }, JWT_SECRET, { expiresIn: '20m' });

function verifyEmailToken(token, email) {
  try {
    const p = jwt.verify(token, JWT_SECRET);
    return p && p.purpose === 'email' && p.email === email;
  } catch { return false; }
}

router.get('/meta', (_req, res) => {
  res.json({ counties: COUNTIES, ageGroups: AGE_GROUPS });
});

/* ---- Email verification (one-time code) -------------------------------- */

router.post('/request-code', async (req, res) => {
  const email = normalizeEmail(req.body && req.body.email);
  if (!email) return res.status(400).json({ error: 'Enter a valid email address.' });

  if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) {
    return res.status(409).json({ error: 'That email is already registered. Try signing in instead.' });
  }

  const existing = db.prepare('SELECT * FROM email_verifications WHERE email = ?').get(email);
  if (existing) {
    const ageSec = (Date.now() - Date.parse(existing.created_at.replace(' ', 'T') + 'Z')) / 1000;
    if (ageSec < 60) return res.status(429).json({ error: 'Please wait a moment before requesting another code.' });
  }

  const code = String(Math.floor(100000 + Math.random() * 900000));
  const expires = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  db.prepare(`
    INSERT INTO email_verifications (email, code, attempts, expires_at, created_at)
    VALUES (?, ?, 0, ?, datetime('now'))
    ON CONFLICT(email) DO UPDATE SET code = excluded.code, attempts = 0, expires_at = excluded.expires_at, created_at = datetime('now')
  `).run(email, code, expires);

  const subject = 'Your Men of Kenya verification code';
  const text = `Karibu, brother.\n\nYour Men of Kenya verification code is ${code}. It expires in 10 minutes. Do not share it.`;
  const html = `<p>Karibu, brother.</p><p>Your Men of Kenya verification code is:</p><p style="font-size:26px;font-weight:bold;letter-spacing:3px">${code}</p><p>It expires in 10 minutes. Do not share it.</p>`;

  try {
    await sendEmail(email, subject, text, html);
  } catch (err) {
    console.error('[auth] email send failed:', err && err.message);
    return res.status(502).json({ error: 'We could not send the email just now. Please try again.' });
  }

  // In development (no email provider configured) return the code so signup is testable.
  res.json({ ok: true, email, dev: !emailConfigured(), devCode: emailConfigured() ? undefined : code });
});

router.post('/verify-code', (req, res) => {
  const email = normalizeEmail(req.body && req.body.email);
  const code = String((req.body && req.body.code) || '').trim();
  if (!email || !code) return res.status(400).json({ error: 'Enter the code we emailed you.' });

  const row = db.prepare('SELECT * FROM email_verifications WHERE email = ?').get(email);
  if (!row) return res.status(400).json({ error: 'Request a code first.' });
  if (Date.parse(row.expires_at) < Date.now()) {
    db.prepare('DELETE FROM email_verifications WHERE email = ?').run(email);
    return res.status(400).json({ error: 'That code has expired. Request a new one.' });
  }
  if (row.attempts >= 5) {
    db.prepare('DELETE FROM email_verifications WHERE email = ?').run(email);
    return res.status(429).json({ error: 'Too many attempts. Request a new code.' });
  }
  if (row.code !== code) {
    db.prepare('UPDATE email_verifications SET attempts = attempts + 1 WHERE email = ?').run(email);
    return res.status(400).json({ error: 'That code is not correct.' });
  }

  db.prepare('DELETE FROM email_verifications WHERE email = ?').run(email);
  res.json({ ok: true, email, emailToken: signEmailToken(email) });
});

/* ---- Account ----------------------------------------------------------- */

router.post('/register', (req, res) => {
  const { fullName, email, password, county, subRegion, ageGroup, interests, bio, emailToken } = req.body || {};
  if (!fullName || !email || !password) {
    return res.status(400).json({ error: 'Name, email and password are required.' });
  }
  if (String(password).length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }
  if (!AGE_GROUPS.includes(ageGroup)) {
    return res.status(400).json({ error: 'Men of Kenya is for men aged 18 and over.' });
  }

  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail || !verifyEmailToken(emailToken, normalizedEmail)) {
    return res.status(400).json({ error: 'Please verify your email before creating an account.' });
  }
  if (db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail)) {
    return res.status(409).json({ error: 'That email is already registered.' });
  }

  const color = COLORS[Math.floor(Math.random() * COLORS.length)];
  // The first 500 members are "founding brothers".
  const founding = db.prepare("SELECT COUNT(*) AS n FROM users WHERE is_demo = 0").get().n < 500 ? 1 : 0;
  const info = db.prepare(`
    INSERT INTO users (full_name, email, password_hash, email_verified, county, sub_region, age_group, interests, bio, avatar_color, is_founding)
    VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    String(fullName).trim(),
    normalizedEmail,
    bcrypt.hashSync(password, 10),
    county || '',
    subRegion || '',
    ageGroup,
    JSON.stringify(Array.isArray(interests) ? interests : []),
    bio || '',
    color,
    founding
  );

  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ token: signToken(row), user: publicUser(row) });
});

router.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' });
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email).trim().toLowerCase());
  if (!row || !bcrypt.compareSync(password, row.password_hash)) {
    return res.status(401).json({ error: 'Wrong email or password.' });
  }
  if (row.status !== 'active') {
    return res.status(403).json({ error: 'This account is not active. Please contact support.' });
  }
  res.json({ token: signToken(row), user: publicUser(row) });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

/* ---- Password reset ---------------------------------------------------- */

const RESET_TOKEN_SECRET = 'mok-password-reset-v1';

function signResetToken(email) {
  return jwt.sign({ purpose: 'reset', email }, RESET_TOKEN_SECRET, { expiresIn: '1h' });
}

function verifyResetToken(token) {
  try {
    const p = jwt.verify(token, RESET_TOKEN_SECRET);
    return p && p.purpose === 'reset' && p.email ? p : null;
  } catch { return null; }
}

router.post('/request-reset', async (req, res) => {
  const email = normalizeEmail(req.body && req.body.email);
  if (!email) return res.status(400).json({ error: 'Enter your email address.' });
  
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user) {
    // Don't reveal if email exists (security best practice)
    return res.json({ ok: true, message: 'If that email is registered, you will receive a password reset link.' });
  }
  
  const resetToken = signResetToken(email);
  const resetLink = `https://menofkenya.co.ke/reset-password?token=${resetToken}`;
  
  const subject = 'Reset your Men of Kenya password';
  const text = `Karibu, brother.\n\nClick this link to reset your password (expires in 1 hour):\n${resetLink}`;
  const html = `<p>Karibu, brother.</p><p>Click this link to reset your password (expires in 1 hour):</p><p><a href="${resetLink}" style="display:inline-block;padding:12px 24px;background:#0b6b3a;color:#fff;text-decoration:none;border-radius:6px;margin-top:8px">${resetLink}</a></p>`;
  
  try {
    await sendEmail(email, subject, text, html);
  } catch (err) {
    console.error('[auth] email send failed:', err && err.message);
    return res.status(502).json({ error: 'We could not send the email just now. Please try again.' });
  }
  
  res.json({ ok: true, message: 'If that email is registered, you will receive a password reset link.', dev: !emailConfigured(), devLink: emailConfigured() ? undefined : resetLink });
});

router.post('/reset-password', (req, res) => {
  const { token, newPassword } = req.body || {};
  if (!token || !newPassword) return res.status(400).json({ error: 'Token and new password are required.' });
  if (String(newPassword).length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  
  const payload = verifyResetToken(token);
  if (!payload) return res.status(400).json({ error: 'Invalid or expired reset link. Request a new one.' });
  
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(payload.email);
  if (!user) return res.status(400).json({ error: 'Invalid reset link.' });
  
  const newHash = bcrypt.hashSync(newPassword, 10);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(newHash, user.id);
  
  res.json({ ok: true, message: 'Password updated successfully. You can now sign in with your new password.' });
});

router.patch('/me', requireAuth, (req, res) => {
  const { fullName, county, ageGroup, interests, bio, avatarUrl } = req.body || {};
  const nextAvatar = typeof avatarUrl === 'string'
    ? (avatarUrl === '' || avatarUrl.startsWith('data:image/') ? avatarUrl.slice(0, 2_000_000) : req.user.avatar_url)
    : req.user.avatar_url;
  db.prepare(`
    UPDATE users SET full_name = ?, county = ?, age_group = ?, interests = ?, bio = ?, avatar_url = ?
    WHERE id = ?
  `).run(
    fullName ?? req.user.full_name,
    county ?? req.user.county,
    AGE_GROUPS.includes(ageGroup) ? ageGroup : req.user.age_group,
    JSON.stringify(Array.isArray(interests) ? interests : JSON.parse(req.user.interests || '[]')),
    bio ?? req.user.bio,
    nextAvatar || '',
    req.user.id
  );
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: publicUser(row) });
});

module.exports = { router, COUNTIES, AGE_GROUPS };

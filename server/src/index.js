'use strict';

const path = require('node:path');
const fs = require('node:fs');
const express = require('express');
const cors = require('cors');

const { attachUser } = require('./auth');
const { db, usingTurso: dbUsingTurso } = require('./db');
const { router: authRoutes } = require('./routes/auth');
const { router: postRoutes } = require('./routes/posts');
const { router: groupRoutes } = require('./routes/groups');
const { router: eventRoutes } = require('./routes/events');
const { router: resourceRoutes } = require('./routes/resources');
const { router: reportRoutes } = require('./routes/reports');
const { router: adminRoutes } = require('./routes/admin');
const { router: directoryRoutes } = require('./routes/directory');
const { router: promptRoutes } = require('./routes/prompt');
const { router: opportunityRoutes } = require('./routes/opportunities');
const { router: notificationRoutes } = require('./routes/notifications');
const { isConfigured: emailConfigured } = require('./email');

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json({ limit: '10mb' })); // room for voice notes + profile photos
app.use(attachUser);

app.get('/api/health', (_req, res) =>
  res.json({
    ok: true,
    service: 'Men of Kenya API',
    email: emailConfigured() ? 'configured' : 'dev',
    database: dbUsingTurso ? 'turso' : 'local'
  })
);

app.use('/api/auth', authRoutes);
app.use('/api/posts', postRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/resources', resourceRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/directory', directoryRoutes);
app.use('/api/prompt', promptRoutes);
app.use('/api/opportunities', opportunityRoutes);
app.use('/api/notifications', notificationRoutes);

// Temporary setup endpoint — secured by secret key, no auth required
// DELETE THIS AFTER SETUP for security
app.post('/api/setup', (req, res) => {
  const { secret, email, action } = req.body || {};
  if (secret !== 'mok-setup-2026-change-this') {
    return res.status(403).json({ error: 'Invalid secret key.' });
  }

  try {
    if (action === 'clear-codes') {
      db.prepare('DELETE FROM email_verifications').run();
      return res.json({ ok: true, message: 'All verification codes cleared.' });
    }

    if (action === 'list-users') {
      const users = db.prepare('SELECT id, email, role, created_at FROM users ORDER BY id LIMIT 50').all();
      return res.json({ ok: true, count: users.length, users });
    }

    if (action === 'make-admin' && email) {
      const target = String(email).toLowerCase().trim();
      const user = db.prepare('SELECT id, role FROM users WHERE email = ?').get(target);
      if (!user) return res.status(404).json({ error: `User not found for ${target}. Sign up first.` });
      db.prepare('UPDATE users SET role = ? WHERE id = ?').run('admin', user.id);
      return res.json({ ok: true, message: `Admin role set for ${target}`, userId: user.id });
    }

    if (action === 'last-error') {
      return res.json({ ok: true, error: global.__lastError || '(none)' });
    }

    res.status(400).json({ error: 'Invalid action.' });
  } catch (e) {
    res.status(500).json({ error: String((e && e.message) || e) });
  }
});

// Serve the built client if it exists (single-command production run).
const clientDist = path.join(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

app.use((err, _req, res, _next) => {
  console.error(err);
  global.__lastError = (err && err.stack) ? String(err.stack).slice(0, 3000) : String(err);
  res.status(500).json({ error: 'Something went wrong on our side.' });
});

process.on('uncaughtException', (e) => {
  global.__lastError = 'UNCAUGHT: ' + String((e && e.stack) || e).slice(0, 2800);
  console.error('uncaughtException', e);
});
process.on('unhandledRejection', (e) => {
  global.__lastError = 'UNHANDLED: ' + String((e && e.stack) || e).slice(0, 2800);
  console.error('unhandledRejection', e);
});

app.listen(PORT, () => {
  console.log(`Men of Kenya API running on http://localhost:${PORT}`);
});

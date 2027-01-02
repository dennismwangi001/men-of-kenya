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
const { router: chatRoutes } = require('./routes/chat');
const { router: streakRoutes } = require('./routes/streaks');
const { router: footballRoutes } = require('./routes/football');
const { router: predictionLeagueRoutes } = require('./routes/prediction-league');
const { router: announcementsRoutes } = require('./routes/announcements');
const { router: wisdomRoutes } = require('./routes/wisdom');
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
app.use('/api/chat', chatRoutes);
app.use('/api/streaks', streakRoutes);
app.use('/api/football', footballRoutes);
app.use('/api/prediction-league', predictionLeagueRoutes);
app.use('/api/announcements', announcementsRoutes);
app.use('/api/wisdom', wisdomRoutes);

// Serve the built client if it exists (single-command production run).
const clientDist = path.join(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on our side.' });
});

app.listen(PORT, () => {
  console.log(`Men of Kenya API running on http://localhost:${PORT}`);
});

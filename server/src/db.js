'use strict';

require('./env'); // load server/.env before reading any env vars

const path = require('node:path');
const fs = require('node:fs');

const DATA_DIR = path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const DB_PATH = process.env.MOK_DB || path.join(DATA_DIR, 'mok.db');

// Hosted libSQL (Turso) keeps data alive across redeploys. When TURSO_DATABASE_URL
// is set we talk to Turso; otherwise we fall back to a local SQLite file so
// development works offline with no setup.
const TURSO_URL = process.env.TURSO_DATABASE_URL || '';
const TURSO_TOKEN = process.env.TURSO_AUTH_TOKEN || '';

let db;
if (TURSO_URL) {
  // A URL with no token is the most common misconfiguration — fail loudly and early.
  if (!TURSO_TOKEN) {
    console.error('[db] TURSO_DATABASE_URL is set but TURSO_AUTH_TOKEN is empty.');
    console.error('     Add TURSO_AUTH_TOKEN to server/.env (Turso dashboard → your database → Create Token).');
    process.exit(1);
  }
  // Synchronous libsql client — API-compatible with node:sqlite.
  const Database = require('libsql');
  db = new Database(TURSO_URL, { authToken: TURSO_TOKEN });
  console.log('[db] connected to Turso:', TURSO_URL.replace(/\/\/.*@/, '//'));
} else {
  const { DatabaseSync } = require('node:sqlite');
  db = new DatabaseSync(DB_PATH);
  // Single-file rollback journal so all committed data lives in mok.db itself.
  db.exec('PRAGMA journal_mode = DELETE;');
  db.exec('PRAGMA foreign_keys = ON;');
}

function migrate() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name     TEXT    NOT NULL,
      email         TEXT    NOT NULL UNIQUE,
      password_hash TEXT    NOT NULL,
      email_verified INTEGER NOT NULL DEFAULT 0,        -- 1 = email confirmed with a one-time code
      county        TEXT    NOT NULL DEFAULT '',
      age_group     TEXT    NOT NULL DEFAULT 'adult',   -- young (18-25) | adult (26+)
      interests     TEXT    NOT NULL DEFAULT '[]',      -- JSON array of tags
      bio           TEXT    NOT NULL DEFAULT '',
      avatar_color  TEXT    NOT NULL DEFAULT '#0b6b3a',
      avatar_url    TEXT    NOT NULL DEFAULT '',        -- optional profile photo (data URL)
      is_founding   INTEGER NOT NULL DEFAULT 0,         -- 1 = joined in the first cohort
      role          TEXT    NOT NULL DEFAULT 'member',  -- member | moderator | admin
      status        TEXT    NOT NULL DEFAULT 'active',  -- active | suspended | banned
      is_demo       INTEGER NOT NULL DEFAULT 0,         -- 1 = sample profile created by the seeder
      created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS groups (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      name        TEXT    NOT NULL,
      description TEXT    NOT NULL DEFAULT '',
      county      TEXT    NOT NULL DEFAULT 'National',
      interest    TEXT    NOT NULL DEFAULT 'General',
      audience    TEXT    NOT NULL DEFAULT 'all',       -- all | young | adult
      min_age     INTEGER NOT NULL DEFAULT 0,
      created_by  INTEGER REFERENCES users(id),
      created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS group_members (
      group_id   INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      user_id    INTEGER NOT NULL REFERENCES users(id)  ON DELETE CASCADE,
      created_at TEXT    NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (group_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS posts (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      group_id     INTEGER REFERENCES groups(id) ON DELETE SET NULL,
      content      TEXT    NOT NULL DEFAULT '',
      category     TEXT    NOT NULL DEFAULT 'General',
      is_anonymous INTEGER NOT NULL DEFAULT 0,
      audio_url    TEXT    NOT NULL DEFAULT '',         -- optional voice note (data URL)
      duration_sec INTEGER NOT NULL DEFAULT 0,          -- length of the voice note
      status       TEXT    NOT NULL DEFAULT 'visible',  -- visible | hidden | removed
      created_at   TEXT    NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS comments (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id      INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      content      TEXT    NOT NULL,
      is_anonymous INTEGER NOT NULL DEFAULT 0,
      status       TEXT    NOT NULL DEFAULT 'visible',
      created_at   TEXT    NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS post_likes (
      post_id    INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT    NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (post_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS event_attendees (
      event_id   INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      user_id    INTEGER NOT NULL REFERENCES users(id)  ON DELETE CASCADE,
      created_at TEXT    NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (event_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS reports (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      reporter_id  INTEGER REFERENCES users(id) ON DELETE SET NULL,
      target_type  TEXT    NOT NULL,   -- post | comment | user | event
      target_id    INTEGER NOT NULL,
      reason       TEXT    NOT NULL,
      details      TEXT    NOT NULL DEFAULT '',
      status       TEXT    NOT NULL DEFAULT 'open',  -- open | reviewing | resolved | dismissed
      resolution   TEXT    NOT NULL DEFAULT '',
      handled_by   INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at   TEXT    NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS resources (
      id       INTEGER PRIMARY KEY AUTOINCREMENT,
      title    TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Wellness',
      body     TEXT NOT NULL DEFAULT '',
      contact  TEXT NOT NULL DEFAULT '',
      is_crisis INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS opportunities (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type        TEXT    NOT NULL DEFAULT 'job',   -- job | gig | tender | partnership | mentorship_offer | mentorship_request
      title       TEXT    NOT NULL,
      description TEXT    NOT NULL DEFAULT '',
      county      TEXT    NOT NULL DEFAULT 'National',
      contact     TEXT    NOT NULL DEFAULT '',      -- optional contact info the poster chooses to share
      is_open     INTEGER NOT NULL DEFAULT 1,
      created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS opportunity_interests (
      opportunity_id INTEGER NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
      user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at     TEXT    NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (opportunity_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS email_verifications (
      email      TEXT    PRIMARY KEY,          -- lowercased email address
      code       TEXT    NOT NULL,
      attempts   INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT    NOT NULL,
      created_at TEXT    NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type       TEXT    NOT NULL,                  -- reply | reaction | circle | event | opportunity
      actor_id   INTEGER REFERENCES users(id) ON DELETE SET NULL,
      target_type TEXT   NOT NULL DEFAULT '',       -- post | comment | group | event | opportunity
      target_id  INTEGER NOT NULL DEFAULT 0,
      text       TEXT    NOT NULL DEFAULT '',
      read_at    TEXT,                              -- NULL = unread
      created_at TEXT    NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS messages (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      room         TEXT    NOT NULL,                    -- general | county:<name> | area:<county>|<sub>
      user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      content      TEXT    NOT NULL,
      status       TEXT    NOT NULL DEFAULT 'visible',  -- visible | removed
      created_at   TEXT    NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_streaks (
      user_id       INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      current_streak INTEGER NOT NULL DEFAULT 0,
      longest_streak INTEGER NOT NULL DEFAULT 0,
      last_check_in  TEXT,                               -- date string YYYY-MM-DD
      updated_at     TEXT    NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS prompts (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      content     TEXT    NOT NULL,
      is_weekly   INTEGER NOT NULL DEFAULT 0,           -- 1 = Wednesday Wisdom
      is_active   INTEGER NOT NULL DEFAULT 1,
      created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS events (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      title        TEXT    NOT NULL,
      description  TEXT    NOT NULL DEFAULT '',
      county       TEXT    NOT NULL DEFAULT '',
      location     TEXT    NOT NULL DEFAULT '',
      starts_at    TEXT    NOT NULL,
      max_attendees INTEGER NOT NULL DEFAULT 0,
      cost         TEXT    NOT NULL DEFAULT 'Free',
      created_by   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status       TEXT    NOT NULL DEFAULT 'published', -- published | cancelled
      is_recurring INTEGER NOT NULL DEFAULT 0,           -- 1 = recurring template
      recurrence   TEXT,                                 -- JSON: {freq: 'weekly', day: 6} (0=Sun, 6=Sat)
      created_at   TEXT    NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_posts_created   ON posts(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_posts_group     ON posts(group_id);
    CREATE INDEX IF NOT EXISTS idx_comments_post   ON comments(post_id);
    CREATE INDEX IF NOT EXISTS idx_reports_status  ON reports(status);
    CREATE INDEX IF NOT EXISTS idx_notif_user      ON notifications(user_id, read_at);
    CREATE INDEX IF NOT EXISTS idx_messages_room   ON messages(room, id);
  `);

  // Additive migrations for databases created before a column existed.
  const likeCols = db.prepare('PRAGMA table_info(post_likes)').all();
  if (!likeCols.some((c) => c.name === 'reaction')) {
    // strength | with_you | respect — existing likes default to "respect".
    db.exec("ALTER TABLE post_likes ADD COLUMN reaction TEXT NOT NULL DEFAULT 'respect';");
  }

  const userCols = db.prepare('PRAGMA table_info(users)').all();
  if (!userCols.some((c) => c.name === 'is_demo')) {
    db.exec('ALTER TABLE users ADD COLUMN is_demo INTEGER NOT NULL DEFAULT 0;');
  }
  if (!userCols.some((c) => c.name === 'email_verified')) {
    db.exec('ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0;');
  }
  if (!userCols.some((c) => c.name === 'avatar_url')) {
    db.exec("ALTER TABLE users ADD COLUMN avatar_url TEXT NOT NULL DEFAULT '';");
  }
  if (!userCols.some((c) => c.name === 'is_founding')) {
    db.exec('ALTER TABLE users ADD COLUMN is_founding INTEGER NOT NULL DEFAULT 0;');
  }
  if (!userCols.some((c) => c.name === 'sub_region')) {
    db.exec("ALTER TABLE users ADD COLUMN sub_region TEXT NOT NULL DEFAULT '';");
  }

  const postCols = db.prepare('PRAGMA table_info(posts)').all();
  if (!postCols.some((c) => c.name === 'audio_url')) {
    db.exec("ALTER TABLE posts ADD COLUMN audio_url TEXT NOT NULL DEFAULT '';");
  }
  if (!postCols.some((c) => c.name === 'duration_sec')) {
    db.exec('ALTER TABLE posts ADD COLUMN duration_sec INTEGER NOT NULL DEFAULT 0;');
  }
  if (!postCols.some((c) => c.name === 'image_url')) {
    db.exec("ALTER TABLE posts ADD COLUMN image_url TEXT NOT NULL DEFAULT '';");
  }

  // Events table — recurring support
  const eventCols = db.prepare('PRAGMA table_info(events)').all();
  if (!eventCols.some((c) => c.name === 'is_recurring')) {
    db.exec('ALTER TABLE events ADD COLUMN is_recurring INTEGER NOT NULL DEFAULT 0;');
  }
  if (!eventCols.some((c) => c.name === 'recurrence')) {
    db.exec('ALTER TABLE events ADD COLUMN recurrence TEXT;');
  }
}

// Phase 3: Prediction League + Announcements
// These are additive — run once, migrations handle existing DBs.

function migratePhase3() {
  // Prediction League tables
  db.exec(`
    CREATE TABLE IF NOT EXISTS prediction_league (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      prediction_id INTEGER NOT NULL,
      fixture_id    INTEGER NOT NULL,
      home_score    INTEGER NOT NULL DEFAULT 0,
      away_score    INTEGER NOT NULL DEFAULT 0,
      points_earned INTEGER NOT NULL DEFAULT 0,
      created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_predleague_user ON prediction_league(user_id);
    CREATE INDEX IF NOT EXISTS idx_predleague_fixture ON prediction_league(fixture_id);
  `);

  // Prediction submissions
  db.exec(`
    CREATE TABLE IF NOT EXISTS prediction_submissions (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      fixture_id   INTEGER NOT NULL,
      home_score   INTEGER NOT NULL DEFAULT 0,
      away_score   INTEGER NOT NULL DEFAULT 0,
      predicted_at TEXT    NOT NULL DEFAULT (datetime('now')),
      status       TEXT    NOT NULL DEFAULT 'pending', -- pending | correct | incorrect
      UNIQUE(user_id, fixture_id)
    );
    CREATE INDEX IF NOT EXISTS idx_predsub_user ON prediction_submissions(user_id);
    CREATE INDEX IF NOT EXISTS idx_predsub_fixture ON prediction_submissions(fixture_id);
  `);

  // Announcements sub-circle
  db.exec(`
    CREATE TABLE IF NOT EXISTS announcements (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      group_id     INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      posted_by    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title        TEXT    NOT NULL,
      content      TEXT    NOT NULL,
      is_pinned    INTEGER NOT NULL DEFAULT 0,      -- pinned to top of Football circle
      created_at   TEXT    NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_announcements_group ON announcements(group_id, is_pinned DESC);
    CREATE INDEX IF NOT EXISTS idx_announcements_created ON announcements(created_at DESC);
  `);

  // Wednesday Wisdom prompts (AI-generated)
  db.exec(`
    CREATE TABLE IF NOT EXISTS wisdom_prompts (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      prompt      TEXT    NOT NULL,
      day_of_week INTEGER NOT NULL,      -- 0=Sun, 1=Mon, ..., 6=Sat
      is_active   INTEGER NOT NULL DEFAULT 1,
      generated_by INTEGER REFERENCES users(id),
      created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_wisdom_day ON wisdom_prompts(day_of_week, is_active);
  `);
}

try {
  migrate();
  migratePhase3();
} catch (err) {
  const msg = String((err && err.message) || err);
  if (TURSO_URL && /jwt|base64|auth|token|unauthor|401|403/i.test(msg)) {
    console.error('\n[db] Could not authenticate with Turso.');
    console.error('     This almost always means TURSO_AUTH_TOKEN is wrong, truncated, expired or has spaces.');
    console.error('     Fix: Turso dashboard → your database → "Create Token" → paste the whole token');
    console.error('     (one line, no quotes) as TURSO_AUTH_TOKEN in server/.env.');
    console.error('     Raw error:', msg, '\n');
  } else {
    console.error('[db] Database setup failed:', msg);
  }
  process.exit(1);
}

module.exports = { db, DB_PATH, usingTurso: Boolean(TURSO_URL) };

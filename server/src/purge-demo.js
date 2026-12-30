'use strict';

// Removes every demo placeholder profile (is_demo = 1) and the content it
// created, leaving real members and their data untouched. Run before launch:
//   npm run purge-demo

const { db } = require('./db');

function purge() {
  const demoCount = db.prepare('SELECT COUNT(*) AS n FROM users WHERE is_demo = 1').get().n;
  if (demoCount === 0) {
    console.log('No demo profiles to remove — the database is already clean.');
    return;
  }

  db.exec('BEGIN');
  try {
    // Groups created by demo members must go first (groups.created_by has no cascade);
    // any real posts inside them are kept and simply detached (group_id -> NULL).
    db.prepare('DELETE FROM groups WHERE created_by IN (SELECT id FROM users WHERE is_demo = 1)').run();
    db.prepare('DELETE FROM posts WHERE user_id IN (SELECT id FROM users WHERE is_demo = 1)').run();
    db.prepare('DELETE FROM events WHERE created_by IN (SELECT id FROM users WHERE is_demo = 1)').run();
    db.prepare('DELETE FROM opportunities WHERE user_id IN (SELECT id FROM users WHERE is_demo = 1)').run();
    const info = db.prepare('DELETE FROM users WHERE is_demo = 1').run();
    db.exec('COMMIT');
    console.log(`Removed ${info.changes} demo profiles and their content. Real members are untouched.`);
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const remaining = db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
  console.log(`Members remaining: ${remaining}.`);
}

purge();

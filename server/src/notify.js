'use strict';

const { db } = require('./db');

/**
 * Record an in-app notification. Never notifies a user about their own action,
 * and silently ignores bad input so callers do not need to care.
 */
function notify({ userId, type, actorId, targetType, targetId, text }) {
  if (!userId) return;
  if (actorId && Number(actorId) === Number(userId)) return; // no self-pings
  try {
    db.prepare(`
      INSERT INTO notifications (user_id, type, actor_id, target_type, target_id, text)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      Number(userId),
      String(type),
      actorId ? Number(actorId) : null,
      String(targetType || ''),
      Number(targetId) || 0,
      String(text || '').slice(0, 240)
    );
  } catch { /* notifications are best-effort */ }
}

module.exports = { notify };

'use strict';

const express = require('express');
const { db } = require('../db');
const { requireAuth } = require('../auth');
const { displayAuthor } = require('../util');
const { notify } = require('../notify');

const router = express.Router();

const REACTIONS = ['strength', 'with_you', 'respect'];

const POST_SELECT = `
  SELECT p.*, u.full_name, u.county, u.avatar_color, u.age_group, u.avatar_url, u.is_founding,
         g.name AS group_name,
         (SELECT COUNT(*) FROM post_likes pl WHERE pl.post_id = p.id) AS reaction_count,
         (SELECT COUNT(*) FROM post_likes pl WHERE pl.post_id = p.id AND pl.reaction = 'strength') AS r_strength,
         (SELECT COUNT(*) FROM post_likes pl WHERE pl.post_id = p.id AND pl.reaction = 'with_you') AS r_with_you,
         (SELECT COUNT(*) FROM post_likes pl WHERE pl.post_id = p.id AND pl.reaction = 'respect') AS r_respect,
         (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id AND c.status = 'visible') AS comment_count,
         (SELECT reaction FROM post_likes pl2 WHERE pl2.post_id = p.id AND pl2.user_id = ?) AS my_reaction
  FROM posts p
  JOIN users u ON u.id = p.user_id
  LEFT JOIN groups g ON g.id = p.group_id
`;

function serializePost(row, me) {
  const anon = !!row.is_anonymous;
  return {
    id: row.id,
    content: row.content,
    audioUrl: row.audio_url || '',
    durationSec: row.duration_sec || 0,
    imageUrl: row.image_url || '',
    category: row.category,
    isAnonymous: anon,
    groupId: row.group_id,
    groupName: row.group_name,
    createdAt: row.created_at,
    author: displayAuthor(row, anon),
    reactions: { strength: row.r_strength, with_you: row.r_with_you, respect: row.r_respect },
    myReaction: row.my_reaction || null,
    likeCount: row.reaction_count,
    commentCount: row.comment_count,
    isMine: me ? row.user_id === me.id : false,
    status: row.status
  };
}

function serializeComment(row, me) {
  const anon = !!row.is_anonymous;
  return {
    id: row.id,
    content: row.content,
    isAnonymous: anon,
    createdAt: row.created_at,
    author: displayAuthor(row, anon),
    isMine: me ? row.user_id === me.id : false
  };
}

router.get('/', (req, res) => {
  const me = req.user;
  const meId = me ? me.id : -1;
  const { scope = 'all', category, groupId, authorId, q } = req.query;

  let where = ["p.status = 'visible'"];
  const params = [meId];

  if (groupId) { where.push('p.group_id = ?'); params.push(Number(groupId)); }
  if (category && category !== 'All') { where.push('p.category = ?'); params.push(category); }
  if (authorId) { where.push('p.user_id = ?'); params.push(Number(authorId)); }
  if (q) { where.push('p.content LIKE ?'); params.push(`%${q}%`); }

  if (scope === 'county' && me?.county) { where.push('u.county = ?'); params.push(me.county); }
  if (scope === 'following' && me) {
    where.push('p.group_id IN (SELECT group_id FROM group_members WHERE user_id = ?)');
    params.push(me.id);
  }

  const sql = `${POST_SELECT} WHERE ${where.join(' AND ')} ORDER BY p.created_at DESC, p.id DESC LIMIT 100`;
  const rows = db.prepare(sql).all(...params);
  res.json({ posts: rows.map((r) => serializePost(r, me)) });
});

router.get('/:id', (req, res) => {
  const me = req.user;
  const row = db.prepare(`${POST_SELECT} WHERE p.id = ? AND p.status = 'visible'`).get(me ? me.id : -1, Number(req.params.id));
  if (!row) return res.status(404).json({ error: 'Post not found.' });
  const post = serializePost(row, me);

  const commentRows = db.prepare(`
    SELECT c.*, u.full_name, u.county, u.avatar_color, u.avatar_url, u.is_founding
    FROM comments c JOIN users u ON u.id = c.user_id
    WHERE c.post_id = ? AND c.status = 'visible'
    ORDER BY c.created_at ASC
  `).all(Number(req.params.id));

  res.json({ post, comments: commentRows.map((c) => serializeComment(c, me)) });
});

router.post('/', requireAuth, (req, res) => {
  const { content, category, groupId, isAnonymous, audioUrl, durationSec, imageUrl } = req.body || {};
  const text = String(content || '').trim().slice(0, 5000);
  const audio = typeof audioUrl === 'string' && audioUrl.startsWith('data:audio/') ? audioUrl : '';
  const image = typeof imageUrl === 'string' && imageUrl.startsWith('data:image/') ? imageUrl : '';
  if (!text && !audio && !image) return res.status(400).json({ error: 'Write something, add a photo, or record a voice note first.' });

  const info = db.prepare(`
    INSERT INTO posts (user_id, group_id, content, category, is_anonymous, audio_url, duration_sec, image_url)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    req.user.id,
    groupId ? Number(groupId) : null,
    text,
    category || 'General',
    isAnonymous ? 1 : 0,
    audio,
    audio ? Math.max(0, Math.min(300, Number(durationSec) || 0)) : 0,
    image
  );

  const row = db.prepare(`${POST_SELECT} WHERE p.id = ?`).get(req.user.id, info.lastInsertRowid);
  res.status(201).json({ post: serializePost(row, req.user) });
});

router.delete('/:id', requireAuth, (req, res) => {
  const row = db.prepare('SELECT * FROM posts WHERE id = ?').get(Number(req.params.id));
  if (!row) return res.status(404).json({ error: 'Post not found.' });
  const isStaff = req.user.role === 'admin' || req.user.role === 'moderator';
  if (row.user_id !== req.user.id && !isStaff) {
    return res.status(403).json({ error: 'You can only remove your own posts.' });
  }
  db.prepare("UPDATE posts SET status = 'removed' WHERE id = ?").run(row.id);
  res.json({ ok: true });
});

router.post('/:id/like', requireAuth, (req, res) => {
  const postId = Number(req.params.id);
  const reaction = String((req.body && req.body.reaction) || 'respect');
  if (!REACTIONS.includes(reaction)) return res.status(400).json({ error: 'Unknown reaction.' });

  const post = db.prepare("SELECT id, user_id FROM posts WHERE id = ? AND status = 'visible'").get(postId);
  if (!post) return res.status(404).json({ error: 'Post not found.' });

  const existing = db.prepare('SELECT reaction FROM post_likes WHERE post_id = ? AND user_id = ?')
    .get(postId, req.user.id);

  if (existing && existing.reaction === reaction) {
    db.prepare('DELETE FROM post_likes WHERE post_id = ? AND user_id = ?').run(postId, req.user.id);
  } else if (existing) {
    db.prepare('UPDATE post_likes SET reaction = ? WHERE post_id = ? AND user_id = ?')
      .run(reaction, postId, req.user.id);
  } else {
    db.prepare('INSERT INTO post_likes (post_id, user_id, reaction) VALUES (?, ?, ?)')
      .run(postId, req.user.id, reaction);
    notify({
      userId: post.user_id,
      type: 'reaction',
      actorId: req.user.id,
      targetType: 'post',
      targetId: postId,
      text: 'Someone reacted to your post.'
    });
  }

  const counts = { strength: 0, with_you: 0, respect: 0 };
  let total = 0;
  for (const r of db.prepare('SELECT reaction, COUNT(*) AS n FROM post_likes WHERE post_id = ? GROUP BY reaction').all(postId)) {
    if (counts[r.reaction] !== undefined) counts[r.reaction] = r.n;
    total += r.n;
  }
  const mine = db.prepare('SELECT reaction FROM post_likes WHERE post_id = ? AND user_id = ?').get(postId, req.user.id);
  res.json({ myReaction: mine ? mine.reaction : null, reactions: counts, likeCount: total });
});

router.post('/:id/comments', requireAuth, (req, res) => {
  const { content, isAnonymous } = req.body || {};
  if (!content || !content.trim()) return res.status(400).json({ error: 'Write a comment first.' });
  const postId = Number(req.params.id);
  const post = db.prepare("SELECT id, user_id FROM posts WHERE id = ? AND status = 'visible'").get(postId);
  if (!post) return res.status(404).json({ error: 'Post not found.' });

  const info = db.prepare(`
    INSERT INTO comments (post_id, user_id, content, is_anonymous) VALUES (?, ?, ?, ?)
  `).run(postId, req.user.id, String(content).trim().slice(0, 2000), isAnonymous ? 1 : 0);

  notify({
    userId: post.user_id,
    type: 'reply',
    actorId: req.user.id,
    targetType: 'post',
    targetId: postId,
    text: 'Someone replied to your post.'
  });

  const row = db.prepare(`
    SELECT c.*, u.full_name, u.county, u.avatar_color, u.avatar_url, u.is_founding
    FROM comments c JOIN users u ON u.id = c.user_id WHERE c.id = ?
  `).get(info.lastInsertRowid);
  res.status(201).json({ comment: serializeComment(row, req.user) });
});

module.exports = { router, serializePost };

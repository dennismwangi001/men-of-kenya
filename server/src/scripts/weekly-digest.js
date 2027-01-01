'use strict';

/**
 * Weekly Digest Email Script
 * 
 * Sends a weekly summary email to all active members with:
 * - Top posts from the past week
 * - Upcoming meetups (next 2 weeks)
 * - Wednesday Wisdom highlight
 * - Streak leaderboard (top 5)
 * 
 * Run via: node src/scripts/weekly-digest.js
 * Schedule: Every Sunday morning (GitHub Actions cron)
 */

require('../env');
const { db } = require('../db');
const { sendEmail } = require('../email');

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const TWO_WEEKS_MS = 2 * WEEK_MS;

function formatDate(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-KE', { weekday: 'short', month: 'short', day: 'numeric' });
}

function formatTime(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit' });
}

async function getTopPosts() {
  const weekAgo = new Date(Date.now() - WEEK_MS).toISOString();
  const posts = db.prepare(`
    SELECT p.*, u.full_name, u.avatar_color, u.avatar_url, u.is_founding,
      (SELECT COUNT(*) FROM post_likes pl WHERE pl.post_id = p.id) AS like_count,
      (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) AS comment_count
    FROM posts p
    JOIN users u ON u.id = p.user_id
    WHERE p.status = 'visible' 
      AND p.created_at >= ?
      AND u.status = 'active'
    ORDER BY (like_count * 3 + comment_count * 2) DESC
    LIMIT 5
  `).all(weekAgo);
  return posts;
}

async function getUpcomingEvents() {
  const now = new Date().toISOString();
  const twoWeeks = new Date(Date.now() + TWO_WEEKS_MS).toISOString();
  const events = db.prepare(`
    SELECT e.*, u.full_name as organiser_name,
      (SELECT COUNT(*) FROM event_attendees ea WHERE ea.event_id = e.id) AS attendee_count
    FROM events e
    JOIN users u ON u.id = e.created_by
    WHERE e.status = 'published'
      AND e.starts_at BETWEEN ? AND ?
      AND u.status = 'active'
    ORDER BY e.starts_at ASC
    LIMIT 6
  `).all(now, twoWeeks);
  return events;
}

async function getWednesdayWisdom() {
  const today = new Date();
  const dayOfWeek = today.getDay();
  const dayIndex = Math.floor(Date.now() / 86400000);
  
  if (dayOfWeek !== 3) return null; // Not Wednesday
  
  const weeklyPrompts = db.prepare(`
    SELECT content FROM prompts WHERE is_weekly = 1 AND is_active = 1
  `).all();
  
  if (weeklyPrompts.length === 0) return null;
  
  return weeklyPrompts[dayIndex % weeklyPrompts.length].content;
}

async function getStreakLeaders() {
  const leaders = db.prepare(`
    SELECT u.full_name, u.avatar_color, u.avatar_url, u.is_founding,
           us.current_streak, us.longest_streak
    FROM user_streaks us
    JOIN users u ON u.id = us.user_id
    WHERE u.status = 'active' AND us.current_streak > 0
    ORDER BY us.current_streak DESC, us.longest_streak DESC
    LIMIT 5
  `).all();
  return leaders;
}

async function getActiveMembers() {
  const members = db.prepare(`
    SELECT id, email, full_name, county
    FROM users
    WHERE status = 'active' AND email_verified = 1 AND role = 'member'
  `).all();
  return members;
}

function buildDigestEmail(member, { topPosts, upcomingEvents, wednesdayWisdom, streakLeaders }) {
  const subject = `Your Weekly MoK Digest — ${new Date().toLocaleDateString('en-KE', { month: 'short', day: 'numeric', year: 'numeric' })}`;
  
  const postsHtml = topPosts.length > 0 ? topPosts.map(post => `
    <div style="margin-bottom: 20px; padding-bottom: 20px; border-bottom: 1px solid #e4e8ec;">
      <div style="display: flex; gap: 10px; margin-bottom: 8px;">
        <div style="width: 36px; height: 36px; border-radius: 50%; background: ${post.avatar_color}; display: flex; align-items: center; justify-content: center; color: white; font-weight: 700; font-size: 14px;">
          ${post.full_name.charAt(0)}
        </div>
        <div>
          <div style="font-weight: 600; font-size: 14px;">${post.full_name}${post.is_founding ? ' <span style="font-size: 10px; background: #f0b429; color: #fff; padding: 1px 4px; border-radius: 3px;">Founding</span>' : ''}</div>
          <div style="font-size: 12px; color: #6b7785;">${formatDate(post.created_at)} · ${post.category}</div>
        </div>
      </div>
      <div style="font-size: 15px; line-height: 1.6; color: #0f1720; margin-left: 46px;">${post.content.slice(0, 300)}${post.content.length > 300 ? '…' : ''}</div>
      <div style="margin-top: 10px; margin-left: 46px; display: flex; gap: 16px; font-size: 12px; color: #6b7785;">
        <span>❤️ ${post.like_count || 0}</span>
        <span>💬 ${post.comment_count || 0}</span>
      </div>
    </div>
  `).join('') : '<p style="color: #6b7785; font-size: 14px;">No posts this week. Be the first to share!</p>';

  const eventsHtml = upcomingEvents.length > 0 ? upcomingEvents.map(ev => `
    <div style="margin-bottom: 16px; padding: 16px; background: #fafbfa; border: 1px solid #e4e8ec; border-radius: 12px;">
      <div style="font-weight: 600; font-size: 15px; margin-bottom: 6px;">${ev.title}</div>
      <div style="font-size: 13px; color: #34404d; display: flex; gap: 16px; flex-wrap: wrap;">
        <span>📅 ${formatDate(ev.starts_at)} at ${formatTime(ev.starts_at)}</span>
        ${ev.location ? `<span>📍 ${ev.location}${ev.county ? `, ${ev.county}` : ''}</span>` : ''}
        <span>👥 ${ev.attendee_count} going</span>
        <span style="background: #e9f4ee; color: #0b6b3a; padding: 2px 8px; border-radius: 999px; font-size: 12px; font-weight: 600;">${ev.cost}</span>
      </div>
    </div>
  `).join('') : '<p style="color: #6b7785; font-size: 14px;">No upcoming meetups. Host one to bring brothers together!</p>';

  const streaksHtml = streakLeaders.length > 0 ? streakLeaders.map((leader, i) => `
    <div style="display: flex; align-items: center; gap: 12px; padding: 12px; background: ${i === 0 ? '#fdf4e0' : '#fafbfa'}; border: 1px solid ${i === 0 ? '#f0b429' : '#e4e8ec'}; border-radius: 10px; margin-bottom: 8px;">
      <div style="width: 40px; height: 40px; border-radius: 50%; background: ${leader.avatar_color}; display: flex; align-items: center; justify-content: center; color: white; font-weight: 700; font-size: 16px;">
        ${leader.full_name.charAt(0)}
      </div>
      <div style="flex: 1;">
        <div style="font-weight: 600;">${leader.full_name}${leader.is_founding ? ' <span style="font-size: 10px; background: #f0b429; color: #fff; padding: 1px 4px; border-radius: 3px;">Founding</span>' : ''}</div>
        <div style="font-size: 13px; color: #6b7785;">🔥 ${leader.current_streak} day streak ${leader.longest_streak > leader.current_streak ? `· best: ${leader.longest_streak}` : ''}</div>
      </div>
      <div style="font-size: 12px; color: #6b7785;">#${i + 1}</div>
    </div>
  `).join('') : '<p style="color: #6b7785; font-size: 14px;">No streaks yet. Check in daily to build yours!</p>';

  const wednesdayHtml = wednesdayWisdom ? `
    <div style="margin: 24px 0; padding: 20px; background: linear-gradient(135deg, #fdf4e0 0%, #fff9ed 50%, #ffffff 100%); border: 1px solid #f0b429; border-radius: 16px;">
      <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 10px;">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#f0b429" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 1 11 12c0-1.38-.5-2.54-1-3.56a5 5 0 1 1 9.92 2.3" /><path d="M15.5 14.5A2.5 2.5 0 0 0 13 12c0-1.38.5-2.54 1-3.56a5 5 0 1 0-9.92 2.3" /><path d="M8.5 14.5c0 3.5 6 4 11 0" /></svg>
        <span style="font-weight: 700; color: #b45309; font-size: 14px; text-transform: uppercase; letter-spacing: 0.5px;">Wednesday Wisdom</span>
      </div>
      <p style="font-size: 15px; line-height: 1.6; color: #1a1a1a; margin: 0;">${wednesdayWisdom}</p>
    </div>
  ` : '';

  return {
    subject,
    html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background: #f4f7f5;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 640px; margin: 0 auto; padding: 20px;">
    <tr>
      <td style="background: #ffffff; border-radius: 20px; overflow: hidden; box-shadow: 0 6px 22px -10px rgba(16,24,32,0.22);">
        <!-- Header -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background: linear-gradient(135deg, #0b6b3a 0%, #094a2b 100%); padding: 30px 24px;">
          <tr>
            <td style="text-align: center;">
              <div style="width: 48px; height: 48px; border-radius: 16px; background: #f0b429; display: inline-flex; align-items: center; justify-content: center; margin-bottom: 12px;">
                <span style="font-size: 24px; font-weight: 800; color: #0b6b3a;">M</span>
              </div>
              <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 800;">Men of Kenya</h1>
              <p style="margin: 8px 0 0; color: rgba(255,255,255,0.8); font-size: 14px;">Your Weekly Brotherhood Digest</p>
            </td>
          </tr>
        </table>

        <!-- Content -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding: 30px 24px;">
          <tr>
            <td>
              <!-- Greeting -->
              <p style="margin: 0 0 24px; font-size: 16px; color: #0f1720;">Hey ${member.full_name.split(' ')[0]},</p>
              <p style="margin: 0 0 24px; font-size: 15px; line-height: 1.6; color: #34404d;">Here's what happened in the brotherhood this week — top posts, upcoming meetups, and the leaders showing up every day.</p>

              <!-- Wednesday Wisdom -->
              ${wednesdayHtml}

              <!-- Top Posts -->
              <div style="margin-bottom: 32px;">
                <h2 style="margin: 0 0 16px; font-size: 18px; font-weight: 700; color: #0f1720; display: flex; align-items: center; gap: 8px;">
                  <span style="width: 4px; height: 18px; background: #0b6b3a; border-radius: 2px;"></span>
                  Top Posts This Week
                </h2>
                ${postsHtml}
              </div>

              <!-- Upcoming Meetups -->
              <div style="margin-bottom: 32px;">
                <h2 style="margin: 0 0 16px; font-size: 18px; font-weight: 700; color: #0f1720; display: flex; align-items: center; gap: 8px;">
                  <span style="width: 4px; height: 18px; background: #0b6b3a; border-radius: 2px;"></span>
                  Upcoming Meetups
                </h2>
                ${eventsHtml}
              </div>

              <!-- Streak Leaders -->
              <div style="margin-bottom: 32px;">
                <h2 style="margin: 0 0 16px; font-size: 18px; font-weight: 700; color: #0f1720; display: flex; align-items: center; gap: 8px;">
                  <span style="width: 4px; height: 18px; background: #f0b429; border-radius: 2px;"></span>
                  Streak Leaders 🔥
                </h2>
                ${streaksHtml}
              </div>

              <!-- Footer CTA -->
              <div style="text-align: center; padding-top: 24px; border-top: 1px solid #e4e8ec;">
                <p style="margin: 0 0 16px; font-size: 15px; color: #34404d;">Keep showing up. The brotherhood grows when we do.</p>
                <a href="https://men-of-kenya-frontend.onrender.com/feed" style="display: inline-block; background: #0b6b3a; color: #ffffff; padding: 14px 28px; border-radius: 999px; font-weight: 700; font-size: 15px; text-decoration: none;">Open MoK</a>
              </div>
            </td>
          </tr>
        </table>

        <!-- Footer -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding: 20px 24px; background: #fafbfa; border-top: 1px solid #e4e8ec;">
          <tr>
            <td style="text-align: center;">
              <p style="margin: 0 0 8px; font-size: 12px; color: #6b7785;">Men of Kenya — A safe space for Kenyan men</p>
              <p style="margin: 0; font-size: 11px; color: #6b7785;">
                <a href="https://men-of-kenya-frontend.onrender.com/guidelines" style="color: #0b6b3a;">Community Rules</a> · 
                <a href="https://men-of-kenya-frontend.onrender.com/privacy" style="color: #0b6b3a;">Privacy</a> · 
                <a href="https://men-of-kenya-frontend.onrender.com/terms" style="color: #0b6b3a;">Terms</a>
              </p>
              <p style="margin: 16px 0 0; font-size: 11px; color: #6b7785;">
                You received this because you're a member of MoK. 
                <a href="https://men-of-kenya-frontend.onrender.com/profile" style="color: #0b6b3a;">Manage email preferences</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `,
    text: `
Men of Kenya — Weekly Digest

Hey ${member.full_name.split(' ')[0]},

Here's what happened in the brotherhood this week:

${wednesdayWisdom ? `WEDNESDAY WISDOM: ${wednesdayWisdom}\n\n` : ''}

TOP POSTS THIS WEEK:
${topPosts.length > 0 ? topPosts.map((p, i) => `${i+1}. ${p.full_name}: ${p.content.slice(0, 150)}... (${p.like_count || 0} likes, ${p.comment_count || 0} comments)`).join('\n') : 'No posts this week.'}

UPCOMING MEETUPS:
${upcomingEvents.length > 0 ? upcomingEvents.map(e => `- ${e.title} · ${formatDate(e.starts_at)} at ${formatTime(e.starts_at)} · ${e.location || ''}${e.county ? `, ${e.county}` : ''} · ${e.attendee_count} going · ${e.cost}`).join('\n') : 'No upcoming meetups.'}

STREAK LEADERS:
${streakLeaders.length > 0 ? streakLeaders.map((l, i) => `${i+1}. ${l.full_name} — ${l.current_streak} day streak`).join('\n') : 'No streaks yet.'}

Open MoK: https://men-of-kenya-frontend.onrender.com/feed

---
Men of Kenya — A safe space for Kenyan men
    `
  };
}

async function main() {
  console.log('[weekly-digest] Starting weekly digest...');
  
  const [topPosts, upcomingEvents, wednesdayWisdom, streakLeaders, members] = await Promise.all([
    getTopPosts(),
    getUpcomingEvents(),
    getWednesdayWisdom(),
    getStreakLeaders(),
    getActiveMembers()
  ]);
  
  console.log(`[weekly-digest] Found ${members.length} active members`);
  console.log(`[weekly-digest] Top posts: ${topPosts.length}, Events: ${upcomingEvents.length}, Streak leaders: ${streakLeaders.length}`);
  
  let sent = 0;
  let failed = 0;
  
  for (const member of members) {
    try {
      const { subject, html, text } = buildDigestEmail(member, { topPosts, upcomingEvents, wednesdayWisdom, streakLeaders });
      await sendEmail({ to: member.email, subject, html, text });
      sent++;
      console.log(`[weekly-digest] Sent to ${member.email}`);
    } catch (err) {
      failed++;
      console.error(`[weekly-digest] Failed to send to ${member.email}:`, err.message);
    }
  }
  
  console.log(`[weekly-digest] Complete. Sent: ${sent}, Failed: ${failed}`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch(err => {
  console.error('[weekly-digest] Fatal error:', err);
  process.exit(1);
});
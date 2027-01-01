'use strict';

const express = require('express');
const { db } = require('../db');

const router = express.Router();

// GET /api/prompt — daily prompt (Wednesday gets special "Wednesday Wisdom" prompt)
router.get('/', (_req, res) => {
  const now = new Date();
  const dayOfWeek = now.getDay(); // 0 = Sunday, 3 = Wednesday
  const dayIndex = Math.floor(Date.now() / 86400000);
  const dateStr = now.toISOString().slice(0, 10);

  let prompt;
  let isWednesday = false;

  if (dayOfWeek === 3) {
    // Wednesday — get a Wednesday Wisdom prompt
    const weeklyPrompts = db.prepare(`
      SELECT content FROM prompts WHERE is_weekly = 1 AND is_active = 1
    `).all();
    if (weeklyPrompts.length > 0) {
      const idx = dayIndex % weeklyPrompts.length;
      prompt = weeklyPrompts[idx].content;
      isWednesday = true;
    }
  }

  if (!prompt) {
    // Daily prompt
    const dailyPrompts = db.prepare(`
      SELECT content FROM prompts WHERE is_weekly = 0 AND is_active = 1
    `).all();
    if (dailyPrompts.length > 0) {
      const idx = dayIndex % dailyPrompts.length;
      prompt = dailyPrompts[idx].content;
    } else {
      // Fallback to hardcoded prompts if DB is empty
      const FALLBACK_PROMPTS = [
        'What is one lesson your father taught you that you still live by?',
        'What is a small win from this week that you have not told anyone about?',
        'What is the hardest thing about being a man in Kenya right now?',
        'Who is a man that shaped you, and have you ever told him?',
        'What is one habit you are trying to build, and what gets in the way?',
        'When did you last feel truly supported by another man?',
        'What is one thing you are carrying that you have not said out loud?',
        'If money were not the issue, what would you spend your days doing?',
        'What advice would you give your 18-year-old self?',
        'What does taking care of your mind look like for you?',
        'What is one business idea you keep thinking about but never start?',
        'How do you want your family to remember you?',
        'What is one thing you are grateful for today?',
        'Which man in your life could use a check-in call this week?',
        'What is something you are proud of that took real struggle?',
        'What does a good friendship between men look like to you?',
        'What is one fear you have about the future — and one hope?',
        'How do you handle stress before it handles you?',
        'What is a skill you want to learn this year, and who could teach you?',
        'What is one way you could help a younger man this month?',
        'What did you learn the hard way that you would not trade away?',
        'Where do you feel most like yourself?',
        'What is one thing you would like the men here to know about you?',
        'What is a decision you are wrestling with right now?',
        'What does strength mean to you, honestly?',
        'What is one tradition or value you want to pass on?',
        'When did you last ask for help, and how did it feel?',
        'What is one thing you could let go of today?',
        'Who is one man you would like to build something with?',
        'What is one small thing that made you smile this week?'
      ];
      prompt = FALLBACK_PROMPTS[dayIndex % FALLBACK_PROMPTS.length];
    }
  }

  res.json({
    prompt,
    date: dateStr,
    is_wednesday: isWednesday
  });
});

module.exports = { router };
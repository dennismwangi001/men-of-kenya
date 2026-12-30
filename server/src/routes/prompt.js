'use strict';

const express = require('express');

const router = express.Router();

// One honest question a day — gives members a reason to open MoK even when
// nobody has posted yet. Cycles through deterministically by date.
const PROMPTS = [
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

router.get('/', (_req, res) => {
  const day = Math.floor(Date.now() / 86400000);
  res.json({
    prompt: PROMPTS[day % PROMPTS.length],
    date: new Date().toISOString().slice(0, 10)
  });
});

module.exports = { router, PROMPTS };

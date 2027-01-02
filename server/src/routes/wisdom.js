'use strict';

const express = require('express');
const router = express.Router();
const { db } = require('../db');
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

// GET /api/wisdom/prompt — get active prompt for today's day of week
router.get('/prompt', async (req, res) => {
  try {
    const dayOfWeek = new Date().getDay(); // 0=Sun, 1=Mon, ..., 6=Sat
    // Wednesday is day 3
    let row = db.prepare(`
      SELECT * FROM wisdom_prompts
      WHERE day_of_week = ? AND is_active = 1
      ORDER BY created_at DESC
      LIMIT 1
    `).get(dayOfWeek);
    
    if (!row) {
      // No prompt for today yet — generate one using Gemini AI
      const analysis = await generateWisdomPrompt(dayOfWeek);
      if (analysis) {
        row = db.prepare(`
          INSERT INTO wisdom_prompts (prompt, day_of_week, is_active, generated_by, created_at)
          VALUES (?, ?, 1, NULL, datetime('now'))
        `).run(analysis.prompt, dayOfWeek);
        res.json({ 
          generated: true, 
          prompt: analysis.prompt, 
          day_of_week: analysis.dayOfWeek,
          is_new: true
        });
      } else {
        res.json({ 
          generated: false, 
          prompt: 'No wisdom prompt available for today. Check back on Wednesday!',
          day_of_week: dayOfWeek,
          is_new: false
        });
      }
    } else {
      res.json({ 
        generated: false, 
        prompt: row.prompt, 
        day_of_week: row.day_of_week,
        is_new: false
      });
    }
  } catch (e) {
    console.error('[wisdom] error:', e.message);
    res.status(500).json({ error: 'Failed to fetch wisdom prompt' });
  }
});

// POST /api/wisdom/generate — generate a new wisdom prompt (AI)
// Body: { day_of_week?: number }
router.post('/generate', async (req, res) => {
  try {
    const { day_of_week } = req.body;
    const targetDay = day_of_week || new Date().getDay();
    
    const analysis = await generateWisdomPrompt(targetDay);
    if (!analysis) {
      return res.status(500).json({ error: 'Failed to generate wisdom prompt' });
    }
    
    const result = db.prepare(`
      INSERT INTO wisdom_prompts (prompt, day_of_week, is_active, generated_by, created_at)
      VALUES (?, ?, 1, NULL, datetime('now'))
    `).run(analysis.prompt, targetDay);
    
    res.json({ 
      success: true, 
      prompt: analysis.prompt,
      day_of_week: analysis.dayOfWeek,
      message: 'Wisdom prompt generated and saved'
    });
  } catch (e) {
    console.error('[wisdom] generate error:', e.message);
    res.status(500).json({ error: 'Failed to generate wisdom prompt' });
  }
});

// Helper: Generate a Wednesday Wisdom prompt using Gemini AI
async function generateWisdomPrompt(dayOfWeek) {
  // Only generate for Wednesday (day 3), but we could extend to other days
  if (dayOfWeek !== 3) {
    return null;
  }
  
  const prompt = `
Generate a thoughtful "Wednesday Wisdom" prompt for a Kenyan men's community called "Men of Kenya". 
The prompt should be reflective, encouraging, and relevant to men's personal growth and community building. 
Keep it concise (2-3 sentences), culturally appropriate for a Kenyan audience, and focused on themes like:
- Overcoming isolation
- Building meaningful connections
- Sharing life experiences
- Personal growth and wisdom
- Community support

Return ONLY the prompt text, no JSON, no analysis, no extra formatting. Just the prompt string itself.
`.trim();

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.7,
            topK: 40,
            topP: 0.95,
            maxOutputTokens: 256,
          }
        }),
      }
    );
    
    if (!response.ok) {
      const errTxt = await response.text();
      console.error('[wisdom] Gemini error:', response.status, errTxt);
      return null;
    }
    
    const data = await response.json();
    if (data.candidates && data.candidates[0] && data.candidates[0].content && 
        data.candidates[0].content.parts && data.candidates[0].content.parts[0]) {
      const generatedPrompt = data.candidates[0].content.parts[0].text.trim();
      return { prompt: generatedPrompt, dayOfWeek: dayOfWeek };
    }
    return null;
  } catch (e) {
    console.error('[wisdom] fetch error:', e.message);
    return null;
  }
}

module.exports = { router };
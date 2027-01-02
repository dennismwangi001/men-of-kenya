'use strict';

const express = require('express');
const router = express.Router();
const { db } = require('../db');

// GET /api/prediction-league/leaderboard — overall points per user
router.get('/leaderboard', async (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT u.full_name, u.email, u.county,
             SUM(pl.points_earned) AS total_points,
             COUNT(pl.id) AS predictions_count
      FROM prediction_league pl
      JOIN users u ON pl.user_id = u.id
      GROUP BY pl.user_id
      ORDER BY total_points DESC
      LIMIT 50
    `).all();
    res.json({ predictions: rows });
  } catch (e) {
    console.error('[prediction-league] leaderboard error:', e.message);
    res.status(500).json({ error: 'Leaderboard unavailable' });
  }
});

// POST /api/prediction-league/submit — submit score prediction for a fixture
router.post('/submit', async (req, res) => {
  try {
    const { user_id, fixture_id, home_score, away_score } = req.body;
    if (!user_id || !fixture_id || home_score === undefined || away_score === undefined) {
      return res.status(400).json({ error: 'user_id, fixture_id, home_score, away_score required' });
    }
    // Check if already submitted
    const existing = db.prepare(
      'SELECT id FROM prediction_league WHERE user_id = ? AND fixture_id = ?'
    ).get(user_id, fixture_id);
    if (existing) {
      return res.status(409).json({ error: 'Prediction already submitted for this fixture' });
    }
    // Insert prediction
    const result = db.prepare(
      'INSERT INTO prediction_league (user_id, fixture_id, home_score, away_score, points_earned, created_at) VALUES (?, ?, ?, ?, 0, datetime("now"))'
    ).run(user_id, fixture_id, home_score, away_score);
    res.json({ 
      success: true, 
      prediction_id: result.lastChanges, // last rowID change count
      message: 'Prediction submitted'
    });
  } catch (e) {
    console.error('[prediction-league] submit error:', e.message);
    res.status(500).json({ error: 'Failed to submit prediction' });
  }
});

// POST /api/prediction-league/result — record actual result and award points
router.post('/result', async (req, res) => {
  try {
    const { fixture_id, home_score, away_score } = req.body;
    if (!fixture_id || home_score === undefined || away_score === undefined) {
      return res.status(400).json({ error: 'fixture_id, home_score, away_score required' });
    }
    // Get all predictions for this fixture
    const predictions = db.prepare(
      'SELECT * FROM prediction_league WHERE fixture_id = ?'
    ).all(fixture_id);
    
    // Update prediction_league with actual scores (for points calculation)
    // and mark prediction_submissions status
    const now = new Date().toISOString();
    
    // Award points: 3 for exact score, 2 for correct winner, 1 for correct draw
    for (const pred of predictions) {
      let points = 0;
      const correctHome = pred.home_score === home_score;
      const correctAway = pred.away_score === away_score;
      const correctWinner = (pred.home_score > pred.away_score && home_score > away_score) ||
                           (pred.home_score < pred.away_score && home_score < away_score) ||
                           (pred.home_score === pred.away_score && home_score === away_score);
      
      if (correctHome && correctAway) points = 3; // Exact score
      else if (correctWinner) points = 2; // Correct winner
      else {
        // Check if they got home/away correct
        if ((home_score > away_score && pred.home_score > pred.away_score) ||
            (home_score < away_score && pred.home_score < pred.away_score) ||
            (home_score === away_score && pred.home_score === pred.away_score)) {
          points = 1; // Correct winner/draw
        }
      }
      
      if (points > 0) {
        db.prepare(
          'UPDATE prediction_league SET points_earned = ? WHERE id = ?'
        ).run(points, pred.id);
      }
    }
    
    // Update or create prediction_submissions
    for (const pred of predictions) {
      const sub = db.prepare(
        'SELECT * FROM prediction_submissions WHERE user_id = ? AND fixture_id = ?'
      ).get(pred.user_id, fixture_id);
      
      if (!sub) {
        db.prepare(
          'INSERT INTO prediction_submissions (user_id, fixture_id, home_score, away_score, status, predicted_at) VALUES (?, ?, ?, ?, ?, ?)'
        ).run(pred.user_id, fixture_id, pred.home_score, pred.away_score, 'correct', now);
      } else {
        db.prepare(
          'UPDATE prediction_submissions SET home_score = ?, away_score = ?, status = ?, predicted_at = ? WHERE id = ?'
        ).run(pred.home_score, pred.away_score, 'correct', now, sub.id);
      }
    }
    
    res.json({ 
      success: true, 
      awarded: predictions.length,
      message: 'Results recorded, points awarded'
    });
  } catch (e) {
    console.error('[prediction-league] result error:', e.message);
    res.status(500).json({ error: 'Failed to record results' });
  }
});

module.exports = { router };
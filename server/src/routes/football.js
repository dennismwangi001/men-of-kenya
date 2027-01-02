'use strict';

const express = require('express');
const router = express.Router();

const RAPIDAPI_KEY = process.env.RAPIDAPI_KEY;
const RAPIDAPI_HOST = process.env.RAPIDAPI_HOST || 'api-football-v1.p.rapidapi.com';
const BASE_URL = `https://${RAPIDAPI_HOST}/v3`;

if (!RAPIDAPI_KEY) {
  console.warn('[football] RAPIDAPI_KEY not set — football endpoints will return 503');
}

async function rapidRequest(endpoint, params = {}) {
  if (!RAPIDAPI_KEY) throw new Error('RapidAPI not configured');
  const url = new URL(`${BASE_URL}${endpoint}`);
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null) url.searchParams.set(k, v);
  });
  const res = await fetch(url.toString(), {
    headers: {
      'X-RapidAPI-Key': RAPIDAPI_KEY,
      'X-RapidAPI-Host': RAPIDAPI_HOST,
    },
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`RapidAPI ${res.status}: ${txt}`);
  }
  return res.json();
}

// GET /api/football/fixtures?date=2025-01-15&league=39&live=true
router.get('/fixtures', async (req, res) => {
  try {
    const { date, league, season, live, team, next, last, timezone } = req.query;
    const data = await rapidRequest('/fixtures', {
      date,
      league,
      season,
      live: live === 'true' ? 'true' : undefined,
      team,
      next,
      last,
      timezone: timezone || 'Africa/Nairobi',
    });
    res.json(data);
  } catch (e) {
    console.error('[football] fixtures error:', e.message);
    res.status(503).json({ error: 'Football data unavailable', detail: e.message });
  }
});

// GET /api/football/fixtures/:id — full match detail (H2H, stats, odds, lineups, injuries)
router.get('/fixtures/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const [fixture, h2h, stats, odds, lineups, injuries, predictions] = await Promise.allSettled([
      rapidRequest('/fixtures', { id }),
      rapidRequest('/fixtures/headtohead', { h2h: id }),
      rapidRequest('/fixtures/statistics', { fixture: id }),
      rapidRequest('/odds', { fixture: id }),
      rapidRequest('/fixtures/lineups', { fixture: id }),
      rapidRequest('/injuries', { fixture: id }),
      rapidRequest('/predictions', { fixture: id }),
    ]);
    res.json({
      fixture: fixture.status === 'fulfilled' ? fixture.value.response[0] : null,
      h2h: h2h.status === 'fulfilled' ? h2h.value.response : [],
      stats: stats.status === 'fulfilled' ? stats.value.response : [],
      odds: odds.status === 'fulfilled' ? odds.value.response : [],
      lineups: lineups.status === 'fulfilled' ? lineups.value.response : [],
      injuries: injuries.status === 'fulfilled' ? injuries.value.response : [],
      predictions: predictions.status === 'fulfilled' ? predictions.value.response : [],
    });
  } catch (e) {
    console.error('[football] fixture detail error:', e.message);
    res.status(503).json({ error: 'Match detail unavailable', detail: e.message });
  }
});

// GET /api/football/search?q=arsenal chelsea
router.get('/search', async (req, res) => {
  try {
    const { q } = req.query;
    if (!q || q.length < 2) return res.json({ response: [] });
    const data = await rapidRequest('/teams', { search: q });
    res.json(data);
  } catch (e) {
    console.error('[football] search error:', e.message);
    res.status(503).json({ error: 'Search unavailable', detail: e.message });
  }
});

// GET /api/football/leagues — list leagues for filter dropdown
router.get('/leagues', async (req, res) => {
  try {
    const data = await rapidRequest('/leagues', { current: 'true' });
    // Filter to popular + Kenyan leagues
    const popular = [39, 140, 78, 61, 345, 144, 88, 94, 135, 253, 203, 210, 218, 265, 266, 267, 268, 269, 270, 271, 272, 273, 274, 275, 276, 277, 278, 279, 280, 281, 282, 283, 284, 285, 286, 287, 288, 289, 290, 291, 292, 293, 294, 295, 296, 297, 298, 299, 300, 301, 302, 303, 304, 305, 306, 307, 308, 309, 310, 311, 312, 313, 314, 315, 316, 317, 318, 319, 320, 321, 322, 323, 324, 325, 326, 327, 328, 329, 330, 331, 332, 333, 334, 335, 336, 337, 338, 339, 340, 341, 342, 343, 344, 345, 346, 347, 348, 349, 350];
    const filtered = data.response.filter(l => popular.includes(l.league.id));
    res.json({ response: filtered });
  } catch (e) {
    console.error('[football] leagues error:', e.message);
    res.status(503).json({ error: 'Leagues unavailable', detail: e.message });
  }
});

// GET /api/football/standings?league=39&season=2024
router.get('/standings', async (req, res) => {
  try {
    const { league, season } = req.query;
    if (!league) return res.status(400).json({ error: 'league required' });
    const data = await rapidRequest('/standings', { league, season: season || new Date().getFullYear() });
    res.json(data);
  } catch (e) {
    console.error('[football] standings error:', e.message);
    res.status(503).json({ error: 'Standings unavailable', detail: e.message });
  }
});

// GET /api/football/topscorers?league=39&season=2024
router.get('/topscorers', async (req, res) => {
  try {
    const { league, season } = req.query;
    if (!league) return res.status(400).json({ error: 'league required' });
    const data = await rapidRequest('/players/topscorers', { league, season: season || new Date().getFullYear() });
    res.json(data);
  } catch (e) {
    console.error('[football] topscorers error:', e.message);
    res.status(503).json({ error: 'Top scorers unavailable', detail: e.message });
  }
});

module.exports = { router };
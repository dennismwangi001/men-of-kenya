'use strict';

const express = require('express');
const router = express.Router();

const RAPIDAPI_KEY = process.env.RAPIDAPI_KEY;
const RAPIDAPI_HOST = process.env.RAPIDAPI_HOST || 'free-api-live-football-data.p.rapidapi.com';
const BASE_URL = `https://${RAPIDAPI_HOST}`;

if (!RAPIDAPI_KEY) {
  console.warn('[football] RAPIDAPI_KEY not set — football endpoints will return 503');
}

async function smartRequest(endpoint, params = {}) {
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
    throw new Error(`SmartAPI ${res.status}: ${txt}`);
  }
  return res.json();
}

// GET /api/football/fixtures?date=2025-01-15&league=39&live=true
router.get('/fixtures', async (req, res) => {
  try {
    const { date, league, season, live, team, timezone } = req.query;
    // Smart API uses 'date' (YYYY-MM-DD), 'league_id', 'timezone'
    const data = await smartRequest('/fixtures', {
      date,
      league_id: league,
      season,
      live: live === 'true' ? 'true' : undefined,
      team_id: team,
      timezone: timezone || 'Africa/Nairobi',
    });
    // Normalize to API-Football-like structure for client compatibility
    const normalized = {
      get: 'fixtures',
      parameters: { date, league, season, live, team, timezone },
      errors: [],
      results: data.data?.length || 0,
      paging: { current: 1, total: 1 },
      response: (data.data || []).map(f => ({
        fixture: {
          id: f.id,
          referee: f.referee,
          timezone: f.timezone,
          date: f.date,
          timestamp: f.timestamp,
          periods: { first: f.periods?.first, second: f.periods?.second },
          venue: f.venue ? { id: f.venue.id, name: f.venue.name, city: f.venue.city } : null,
          status: {
            long: f.status?.long,
            short: f.status?.short,
            elapsed: f.status?.elapsed,
          },
        },
        league: {
          id: f.league?.id,
          name: f.league?.name,
          country: f.league?.country,
          logo: f.league?.logo,
          flag: f.league?.flag,
          season: f.league?.season,
          round: f.league?.round,
        },
        teams: {
          home: { id: f.teams?.home?.id, name: f.teams?.home?.name, logo: f.teams?.home?.logo },
          away: { id: f.teams?.away?.id, name: f.teams?.away?.name, logo: f.teams?.away?.logo },
        },
        goals: {
          home: f.goals?.home,
          away: f.goals?.away,
        },
        score: {
          halftime: f.score?.halftime,
          fulltime: f.score?.fulltime,
          extratime: f.score?.extratime,
          penalty: f.score?.penalty,
        },
      })),
    };
    res.json(normalized);
  } catch (e) {
    console.error('[football] fixtures error:', e.message);
    res.status(503).json({ error: 'Football data unavailable', detail: e.message });
  }
});

// GET /api/football/fixtures/:id — full match detail
router.get('/fixtures/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const [fixture, h2h, stats, odds, lineups, injuries, predictions, standings] = await Promise.allSettled([
      smartRequest('/fixtures', { id }),
      smartRequest('/h2h', { fixture_id: id }),
      smartRequest('/statistics', { fixture_id: id }),
      smartRequest('/odds', { fixture_id: id }),
      smartRequest('/lineups', { fixture_id: id }),
      smartRequest('/injuries', { fixture_id: id }),
      smartRequest('/predictions', { fixture_id: id }),
      smartRequest('/standings', { league_id: req.query.league, season: req.query.season }),
    ]);

    const fixtureData = fixture.status === 'fulfilled' ? fixture.value.data?.[0] : null;

    res.json({
      fixture: fixtureData ? {
        fixture: {
          id: fixtureData.id,
          referee: fixtureData.referee,
          timezone: fixtureData.timezone,
          date: fixtureData.date,
          timestamp: fixtureData.timestamp,
          periods: fixtureData.periods,
          venue: fixtureData.venue,
          status: fixtureData.status,
        },
        league: fixtureData.league,
        teams: fixtureData.teams,
        goals: fixtureData.goals,
        score: fixtureData.score,
      } : null,
      h2h: h2h.status === 'fulfilled' ? h2h.value.data : [],
      stats: stats.status === 'fulfilled' ? stats.value.data : [],
      odds: odds.status === 'fulfilled' ? odds.value.data : [],
      lineups: lineups.status === 'fulfilled' ? lineups.value.data : [],
      injuries: injuries.status === 'fulfilled' ? injuries.value.data : [],
      predictions: predictions.status === 'fulfilled' ? predictions.value.data : [],
      standings: standings.status === 'fulfilled' ? standings.value.data : [],
    });
  } catch (e) {
    console.error('[football] fixture detail error:', e.message);
    res.status(503).json({ error: 'Match detail unavailable', detail: e.message });
  }
});

// GET /api/football/search?q=arsenal
router.get('/search', async (req, res) => {
  try {
    const { q } = req.query;
    if (!q || q.length < 2) return res.json({ response: [] });
    const data = await smartRequest('/teams', { search: q });
    const normalized = {
      response: (data.data || []).map(t => ({
        team: {
          id: t.id,
          name: t.name,
          code: t.code,
          country: t.country,
          founded: t.founded,
          national: t.national,
          logo: t.logo,
        },
        venue: t.venue ? { id: t.venue.id, name: t.venue.name, city: t.venue.city, capacity: t.venue.capacity } : null,
      })),
    };
    res.json(normalized);
  } catch (e) {
    console.error('[football] search error:', e.message);
    res.status(503).json({ error: 'Search unavailable', detail: e.message });
  }
});

// GET /api/football/leagues
router.get('/leagues', async (req, res) => {
  try {
    const data = await smartRequest('/leagues');
    const popular = [39, 140, 78, 61, 135, 345, 94, 88, 203, 218, 253, 144];
    const filtered = (data.data || []).filter(l => popular.includes(l.id));
    res.json({
      response: filtered.map(l => ({
        league: { id: l.id, name: l.name, type: l.type, logo: l.logo },
        country: { name: l.country, code: l.country_code, flag: l.flag },
        seasons: l.seasons?.map(s => ({ year: s.year, start: s.start, end: s.end, current: s.current })),
      })),
    });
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
    const data = await smartRequest('/standings', { league_id: league, season: season || new Date().getFullYear() });
    res.json({
      response: (data.data || []).map(s => ({
        league: { id: s.league_id, name: s.league_name, country: s.country, logo: s.logo, flag: s.flag, season: s.season },
        standings: s.standings?.map(st => ({
          rank: st.rank,
          team: { id: st.team_id, name: st.team_name, logo: st.team_logo },
          points: st.points,
          goalsDiff: st.goalsDiff,
          group: st.group,
          form: st.form,
          status: st.status,
          description: st.description,
          all: st.all,
          home: st.home,
          away: st.away,
        })),
      })),
    });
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
    const data = await smartRequest('/topscorers', { league_id: league, season: season || new Date().getFullYear() });
    res.json({
      response: (data.data || []).map(p => ({
        player: { id: p.player_id, name: p.player_name, photo: p.player_photo },
        statistics: [{
          team: { id: p.team_id, name: p.team_name, logo: p.team_logo },
          league: { id: league, season: season },
          games: { appearences: p.appearences, minutes: p.minutes, rating: p.rating },
          goals: { total: p.goals_total, assists: p.assists, penalties: p.penalties },
        }],
      })),
    });
  } catch (e) {
    console.error('[football] topscorers error:', e.message);
    res.status(503).json({ error: 'Top scorers unavailable', detail: e.message });
  }
});

module.exports = { router };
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
    const { date, league, live, timezone } = req.query;
    // Smart API uses date format YYYYMMDD for football-get-matches-by-date
    const dateStr = date ? date.replace(/-/g, '') : new Date().toISOString().split('T')[0].replace(/-/g, '');
    
    const data = await smartRequest('/football-get-matches-by-date', {
      date: dateStr,
    });

    let matches = data.response?.matches || [];
    
    // Filter by league if provided
    if (league) {
      matches = matches.filter(m => m.leagueId == league);
    }

    // Normalize to API-Football-like structure for client compatibility
    const normalized = {
      get: 'fixtures',
      parameters: { date, league, live, timezone },
      errors: [],
      results: matches.length,
      paging: { current: 1, total: 1 },
      response: matches.map(m => ({
        fixture: {
          id: m.id,
          referee: null,
          timezone: timezone || 'Africa/Nairobi',
          date: m.time,
          timestamp: m.timeTS ? Math.floor(m.timeTS / 1000) : null,
          periods: { first: null, second: null },
          venue: null,
          status: {
            long: m.status,
            short: statusShort(m.status),
            elapsed: null,
          },
        },
        league: {
          id: m.leagueId,
          name: null, // Will need league lookup
          country: null,
          logo: null,
          flag: null,
          season: new Date(m.time).getFullYear(),
          round: m.tournamentStage,
        },
        teams: {
          home: { id: m.home?.id, name: m.home?.name, logo: null },
          away: { id: m.away?.id, name: m.away?.name, logo: null },
        },
        goals: {
          home: m.home?.score ?? null,
          away: m.away?.score ?? null,
        },
        score: {
          halftime: null,
          fulltime: { home: m.home?.score ?? null, away: m.away?.score ?? null },
          extratime: null,
          penalty: null,
        },
      })),
    };
    res.json(normalized);
  } catch (e) {
    console.error('[football] fixtures error:', e.message);
    res.status(503).json({ error: 'Football data unavailable', detail: e.message });
  }
});

function statusShort(status) {
  const map = {
    'Not Started': 'NS',
    '1st Half': '1H',
    'Half Time': 'HT',
    '2nd Half': '2H',
    'Ended': 'FT',
    'Finished': 'FT',
    'Postponed': 'PST',
    'Cancelled': 'CANC',
    'Suspended': 'SUSP',
    'Interrupted': 'INT',
    'After Penalties': 'PEN',
  };
  return map[status] || status.substring(0, 2).toUpperCase();
}

// GET /api/football/fixtures/:id — full match detail
router.get('/fixtures/:id', async (req, res) => {
  try {
    const { id } = req.params;
    // Note: These endpoints may not exist on Smart API - returning basic fixture for now
    const [fixture, h2h, stats, odds, lineups, injuries, predictions, standings] = await Promise.allSettled([
      smartRequest('/football-get-matches-by-date', { date: new Date().toISOString().split('T')[0].replace(/-/g, '') }).then(d => d.response?.matches?.find(m => m.id == id)),
      Promise.resolve(null), // h2h
      Promise.resolve(null), // stats
      Promise.resolve(null), // odds
      Promise.resolve(null), // lineups
      Promise.resolve(null), // injuries
      Promise.resolve(null), // predictions
      Promise.resolve(null), // standings
    ]);

    const fixtureData = fixture.status === 'fulfilled' ? fixture.value : null;

    res.json({
      fixture: fixtureData ? {
        fixture: {
          id: fixtureData.id,
          referee: null,
          timezone: 'Africa/Nairobi',
          date: fixtureData.time,
          timestamp: fixtureData.timeTS ? Math.floor(fixtureData.timeTS / 1000) : null,
          periods: { first: null, second: null },
          venue: null,
          status: {
            long: fixtureData.status,
            short: statusShort(fixtureData.status),
            elapsed: null,
          },
        },
        league: {
          id: fixtureData.leagueId,
          name: null,
          country: null,
          logo: null,
          flag: null,
          season: new Date(fixtureData.time).getFullYear(),
          round: fixtureData.tournamentStage,
        },
        teams: {
          home: { id: fixtureData.home?.id, name: fixtureData.home?.name, logo: null },
          away: { id: fixtureData.away?.id, name: fixtureData.away?.name, logo: null },
        },
        goals: {
          home: fixtureData.home?.score ?? null,
          away: fixtureData.away?.score ?? null,
        },
        score: {
          halftime: null,
          fulltime: { home: fixtureData.home?.score ?? null, away: fixtureData.away?.score ?? null },
          extratime: null,
          penalty: null,
        },
      } : null,
      h2h: [],
      stats: [],
      odds: [],
      lineups: [],
      injuries: [],
      predictions: [],
      standings: [],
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
    // Teams search endpoint - need correct path from user
    const data = await smartRequest('/teams/search', { q }); // TODO: confirm exact endpoint
    // Normalize based on expected response: { response: { suggestions: [{ id, name }] } }
    const suggestions = data.response?.suggestions || [];
    const normalized = {
      response: suggestions.map(t => ({
        team: {
          id: t.id,
          name: t.name,
          code: null,
          country: null,
          founded: null,
          national: false,
          logo: null,
        },
        venue: null,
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
    // Normalize: { response: { leagues: [{ id, name, shortName, countryId, color, imageVersion }] } }
    const leagues = data.response?.leagues || [];
    // Filter to popular major leagues for dropdown
    const popularIds = [7, 35, 17, 11, 39, 140, 78, 61, 135, 345, 94, 88, 203, 218, 253, 144];
    const filtered = leagues.filter(l => popularIds.includes(l.id) || popularIds.includes(l.leagueId));
    res.json({
      response: (filtered.length ? filtered : leagues.slice(0, 30)).map(l => ({
        league: { 
          id: l.id, 
          name: l.name, 
          shortName: l.shortName, 
          type: 'League', 
          logo: l.imageVersion ? `https://images.sofascore.com/api/v1/league/image/${l.imageVersion}` : null,
          color: l.color,
        },
        country: { 
          name: null, // would need country lookup
          code: null, 
          flag: null 
        },
        seasons: l.currentSeasonNum ? [{ year: l.currentSeasonNum, current: true }] : [],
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
      response: (data.response?.standings || data.data || []).map(s => ({
        league: { id: s.league_id || s.leagueId, name: s.league_name, country: s.country, logo: s.logo, flag: s.flag, season: s.season },
        standings: (s.standings || []).map(st => ({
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
      response: (data.response?.topscorers || data.data || []).map(p => ({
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
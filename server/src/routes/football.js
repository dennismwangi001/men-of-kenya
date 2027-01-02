'use strict';

const express = require('express');
const router = express.Router();

const RAPIDAPI_KEY = process.env.RAPIDAPI_KEY;
const RAPIDAPI_HOST = process.env.RAPIDAPI_HOST || 'free-api-live-football-data.p.rapidapi.com';
const BASE_URL = `https://${RAPIDAPI_HOST}`;

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1';

if (!RAPIDAPI_KEY) {
  console.warn('[football] RAPIDAPI_KEY not set — football endpoints will return 503');
}
if (!GEMINI_API_KEY) {
  console.warn('[football] GEMINI_API_KEY not set — AI analysis will return 503');
}

// In-memory cache for leagues (refreshed on each fixtures request if stale)
let leaguesCache = null;
let leaguesCacheTime = 0;

// Fixtures cache (date-based)
let fixturesCache = new Map(); // key: dateStr, value: { data, timestamp }
const FIXTURES_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

// General cache helper
function getCached(cacheMap, key, ttl) {
  const entry = cacheMap.get(key);
  if (entry && Date.now() - entry.timestamp < ttl) {
    console.log(`[football] Cache hit: ${key}`);
    return entry.data;
  }
  return null;
}

function setCached(cacheMap, key, data) {
  cacheMap.set(key, { data, timestamp: Date.now() });
  // Prevent memory leak: limit cache size
  if (cacheMap.size > 50) {
    const firstKey = cacheMap.keys().next().value;
    cacheMap.delete(firstKey);
  }
}

const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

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

// Static logo mapping for popular leagues (using SofaScore CDN imageVersion)
const LEAGUE_LOGOS = {
  7: 135696,     // Premier League
  572: 135697,   // UEFA Champions League
  573: 135698,   // UEFA Europa League
  11: 135699,    // LaLiga
  8: 135700,     // FA Cup
  17: 135701,    // Serie A
  25: 135702,    // Bundesliga
  9: 135703,     // EFL Cup
  10: 135704,    // Community Shield
  35: 135705,    // Ligue 1
};

async function getLeaguesLookup() {
  const now = Date.now();
  if (leaguesCache && now - leaguesCacheTime < CACHE_TTL) {
    return leaguesCache;
  }
  try {
    const data = await smartRequest('/football-popular-leagues');
    const leagues = data.response?.popular || [];
    // Build lookup: leagueId -> {name, logo, flag, country}
    const lookup = {};
    for (const l of leagues) {
      // Use static imageVersion for logos, fallback to API if available
      const imageVersion = LEAGUE_LOGOS[l.id] || l.imageVersion;
      const logo = imageVersion 
        ? `https://images.sofascore.com/api/v1/league/image/${imageVersion}`
        : null;
      lookup[l.id] = {
        name: l.localizedName || l.name,
        shortName: l.name,
        logo,
        flag: null, // Could add country flag if countryid is available
        country: null,
      };
    }
    leaguesCache = lookup;
    leaguesCacheTime = now;
    console.log(`[football] Cached ${Object.keys(lookup).length} leagues`);
    return lookup;
  } catch (e) {
    console.error('[football] Failed to fetch leagues for lookup:', e.message);
    return leaguesCache || {};
  }
}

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

// Helper to extract team name/logo from various possible field names
function getTeamInfo(team) {
  if (!team) return { id: null, name: 'Unknown', logo: null };
  const name = team.name || team.teamName || team.displayName || team.shortName || team.title || 'Unknown';
  const logo = team.logo || team.image || team.logoUrl || team.badge || team.crest || null;
  // Fallback: SofaScore team logo URL (works for most teams with numeric IDs)
  const fallbackLogo = team.id ? `https://images.sofascore.com/api/v1/team/image/${team.id}` : null;
  return { id: team.id, name, logo: logo || fallbackLogo };
}

// Normalize a single match object
function normalizeMatch(m, leaguesLookup) {
  const leagueInfo = leaguesLookup[m.leagueId] || {};
  return {
    fixture: {
      id: m.id,
      referee: null,
      timezone: 'Africa/Nairobi',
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
      name: leagueInfo.name || `League ${m.leagueId}`,
      country: leagueInfo.country,
      logo: leagueInfo.logo,
      flag: leagueInfo.flag,
      season: new Date(m.time).getFullYear(),
      round: m.tournamentStage,
    },
    teams: {
      home: getTeamInfo(m.home),
      away: getTeamInfo(m.away),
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
  };
}

// GET /api/football/fixtures?date=2025-01-15&league=39&live=true
router.get('/fixtures', async (req, res) => {
  try {
    const { date, league, live, timezone } = req.query;
    // Smart API uses date format YYYYMMDD for football-get-matches-by-date
    const dateStr = date ? date.replace(/-/g, '') : new Date().toISOString().split('T')[0].replace(/-/g, '');
    
    // Check cache first
    const cached = getCached(fixturesCache, dateStr, FIXTURES_CACHE_TTL);
    if (cached) {
      // Still need leagues lookup for normalization
      const leaguesLookup = await getLeaguesLookup();
      let matches = cached.response?.matches || [];
      if (league) {
        matches = matches.filter(m => m.leagueId == league);
      }
      return res.json({
        get: 'fixtures',
        parameters: { date, league, live, timezone },
        errors: [],
        results: matches.length,
        paging: { current: 1, total: 1 },
        response: matches.map(m => normalizeMatch(m, leaguesLookup)),
      });
    }

    const [data, leaguesLookup] = await Promise.all([
      smartRequest('/football-get-matches-by-date', { date: dateStr }),
      getLeaguesLookup(),
    ]);

    let matches = data.response?.matches || [];
    
    // Cache the raw response
    setCached(fixturesCache, dateStr, data);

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
      response: matches.map(m => normalizeMatch(m, leaguesLookup)),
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
    const [leaguesLookup] = await Promise.all([getLeaguesLookup()]);
    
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
    const leagueInfo = fixtureData ? (leaguesLookup[fixtureData.leagueId] || {}) : {};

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
          name: leagueInfo.name || `League ${fixtureData.leagueId}`,
          country: leagueInfo.country,
          logo: leagueInfo.logo,
          flag: leagueInfo.flag,
          season: new Date(fixtureData.time).getFullYear(),
          round: fixtureData.tournamentStage,
        },
        teams: {
          home: getTeamInfo(fixtureData.home),
          away: getTeamInfo(fixtureData.away),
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
    // Teams search endpoint: /football-teams-search?search=
    const data = await smartRequest('/football-teams-search', { search: q });
    // Normalize based on response: { response: { suggestions: [{ id, name }] } }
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
    // Smart API uses /football-popular-leagues (not /leagues)
    const data = await smartRequest('/football-popular-leagues');
    // Normalize: { response: { popular: [{ id, name, localizedName, countryid, imageVersion }] } }
    const leagues = data.response?.popular || [];
    res.json({
      response: leagues.map(l => {
        const imageVersion = LEAGUE_LOGOS[l.id] || l.imageVersion;
        const logo = imageVersion 
          ? `https://images.sofascore.com/api/v1/league/image/${imageVersion}`
          : null;
        return {
          league: { 
            id: l.id, 
            name: l.localizedName || l.name, 
            shortName: l.name, 
            type: 'League', 
            logo,
            color: null,
          },
          country: { 
            name: null, // would need country lookup from countryid
            code: null, 
            flag: null 
          },
          seasons: [{ year: new Date().getFullYear(), current: true }],
        };
      }),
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

// POST /api/football/analyze — AI match analysis (Forebet-style)
router.post('/analyze', async (req, res) => {
  try {
    if (!GEMINI_API_KEY) {
      return res.status(503).json({ error: 'AI analysis not configured (GEMINI_API_KEY missing)' });
    }
    const { fixture, h2h, stats, odds, league, teams } = req.body;
    if (!fixture) {
      return res.status(400).json({ error: 'fixture object required' });
    }

    // Build prompt for Forebet-style analysis
    const prompt = buildAnalysisPrompt({ fixture, h2h, stats, odds, league, teams });
    
    const geminiRes = await fetch(`${GEMINI_BASE_URL}/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.3,
          topK: 32,
          topP: 0.95,
          maxOutputTokens: 2048,
        },
      }),
    });

    if (!geminiRes.ok) {
      const err = await geminiRes.text();
      console.error('[football] Gemini error:', geminiRes.status, err);
      return res.status(502).json({ error: 'AI analysis failed', detail: err });
    }

    const geminiData = await geminiRes.json();
    const analysisText = geminiData.candidates?.[0]?.content?.parts?.[0]?.text || 'No analysis generated';
    
    res.json({ analysis: analysisText, model: GEMINI_MODEL });
  } catch (e) {
    console.error('[football] analyze error:', e.message);
    res.status(500).json({ error: 'Analysis failed', detail: e.message });
  }
});

function buildAnalysisPrompt({ fixture, h2h, stats, odds, league, teams }) {
  const home = teams?.home || fixture?.teams?.home;
  const away = teams?.away || fixture?.teams?.away;
  const leagueName = league?.name || fixture?.league?.name;
  const matchDate = fixture?.fixture?.date;
  const status = fixture?.fixture?.status?.long;
  const homeScore = fixture?.goals?.home;
  const awayScore = fixture?.goals?.away;

  return `You are a professional football analyst (like Forebet). Provide a concise, data-driven match analysis for:

**Match:** ${home?.name} vs ${away?.name}
**League:** ${leagueName}
**Date/Time:** ${matchDate}
**Status:** ${status} ${homeScore !== null && awayScore !== null ? `(${homeScore}-${awayScore})` : ''}

**Available Data:**
${h2h?.length ? `H2H (last ${h2h.length}): ${h2h.map(m => `${m.teams.home.name} ${m.goals.home}-${m.goals.away} ${m.teams.away.name}`).join('; ')}` : 'H2H: Not available'}
${stats?.length ? `Stats: ${JSON.stringify(stats.slice(0, 10))}` : 'Stats: Not available'}
${odds?.length ? `Odds (1X2): ${odds.map(o => `${o.label}: ${o.odd}`).join(', ')}` : 'Odds: Not available'}

**Required Output (structured):**

1. **WIN PROBABILITIES** (Poisson-style %):
   - Home Win: XX%
   - Draw: XX%
   - Away Win: XX%

2. **CORRECT SCORE PREDICTIONS** (top 3):
   - X-Y (XX%)
   - X-Y (XX%)
   - X-Y (XX%)

3. **KEY MARKETS**:
   - Over/Under 2.5: Over XX% / Under XX%
   - BTTS (Both Teams To Score): Yes XX% / No XX%
   - Double Chance: 1X XX% / X2 XX% / 12 XX%

4. **VALUE BETS** (if odds provided):
   - Market: [selection] @ [odds] — Edge: [+/-X%]

5. **KEY FACTORS** (3-5 bullet points):
   - Form, injuries, H2H trend, home/away strength, motivation, etc.

6. **RISK FLAGS** (red flags):
   - Late team news, weather, referee, schedule congestion, etc.

7. **VERDICT** (1-2 sentences):
   - Recommended lean with confidence level (High/Medium/Low)

Be concise. Use percentages. No fluff.`;
}

module.exports = { router };
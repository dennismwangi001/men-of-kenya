import { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { IconSearch, IconTrophy, IconCalendar, IconClock, IconFilter, IconChevronDown, IconChevronUp, IconSoccer, IconArrowRight, IconExternalLink, IconBrain, IconZap, IconTrendingUp, IconTarget, IconAward } from '../Icons'
import { timeAgo } from '../ui'

const LEAGUE_FLAGS = {
  7: '🏴',    // Premier League
  11: '🇪🇸',   // LaLiga
  25: '🇩🇪',   // Bundesliga
  35: '🇫🇷',   // Ligue 1
  17: '🇮🇹',   // Serie A
  572: '🇪🇺',  // UCL
  573: '🇪🇺',  // UEL
  8: '🏴',    // FA Cup
  9: '🏴',    // EFL Cup
  10: '🏴',   // Community Shield
}

const LEAGUE_COLORS = {
  7: { primary: '#37003C', secondary: '#FFFFFF', name: 'Premier League' },      // PL purple
  11: { primary: '#FFCD00', secondary: '#000000', name: 'LaLiga' },              // LaLiga gold
  25: { primary: '#D00A2B', secondary: '#FFFFFF', name: 'Bundesliga' },          // Bundesliga red
  35: { primary: '#001E5C', secondary: '#FFFFFF', name: 'Ligue 1' },             // Ligue 1 navy
  17: { primary: '#6C5CE7', secondary: '#FFFFFF', name: 'Serie A' },             // Serie A purple
  572: { primary: '#001B5C', secondary: '#FFFFFF', name: 'Champions League' },   // UCL dark blue
  573: { primary: '#F79E1B', secondary: '#000000', name: 'Europa League' },      // UEL orange
}

const STATUS_LABELS = {
  'Not Started': { label: 'NS', class: 'status-ns' },
  '1H': { label: '1H', class: 'status-live' },
  'HT': { label: 'HT', class: 'status-ht' },
  '2H': { label: '2H', class: 'status-live' },
  'ET': { label: 'ET', class: 'status-live' },
  'BT': { label: 'BT', class: 'status-live' },
  'P': { label: 'PEN', class: 'status-live' },
  'SUSP': { label: 'SUSP', class: 'status-susp' },
  'INT': { label: 'INT', class: 'status-susp' },
  'PST': { label: 'PST', class: 'status-pst' },
  'CANC': { label: 'CANC', class: 'status-canc' },
  'ABD': { label: 'ABD', class: 'status-canc' },
  'AWD': { label: 'AWD', class: 'status-awd' },
  'WO': { label: 'WO', class: 'status-awd' },
  'Finished': { label: 'FT', class: 'status-ft' },
  'Postponed': { label: 'PST', class: 'status-pst' },
  'Cancelled': { label: 'CANC', class: 'status-canc' },
}

const today = new Date().toISOString().split('T')[0]
const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0]
const in3days = new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0]
const in7days = new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0]

// Generate mock prediction data for matches without AI analysis yet
function generateMockPrediction(fixture) {
  const homeTeam = fixture.teams?.home?.name || 'Home'
  const awayTeam = fixture.teams?.away?.name || 'Away'
  const league = fixture.league?.name || ''
  const isTopLeague = ['Premier League', 'LaLiga', 'Bundesliga', 'Serie A', 'Ligue 1', 'Champions League', 'Europa League'].some(l => league.includes(l))
  
  // Simulate team strength based on league and name recognition
  const topTeams = ['Arsenal', 'Chelsea', 'Liverpool', 'Manchester City', 'Manchester United', 'Tottenham',
    'Real Madrid', 'Barcelona', 'Atletico Madrid', 'Bayern Munich', 'Borussia Dortmund',
    'PSG', 'Inter', 'AC Milan', 'Juventus', 'Napoli']
  const homeIsTop = topTeams.some(t => homeTeam.includes(t))
  const awayIsTop = topTeams.some(t => awayTeam.includes(t))
  
  let homeStrength = 0.35 + Math.random() * 0.25
  let drawStrength = 0.2 + Math.random() * 0.15
  let awayStrength = 1 - homeStrength - drawStrength
  
  // Adjust for top teams
  if (homeIsTop && !awayIsTop) { homeStrength += 0.15; awayStrength -= 0.1; }
  if (awayIsTop && !homeIsTop) { awayStrength += 0.15; homeStrength -= 0.1; }
  if (homeIsTop && awayIsTop) { homeStrength += 0.05; awayStrength += 0.05; drawStrength += 0.05; }
  
  // Home advantage
  homeStrength += 0.05
  
  // Normalize
  const total = homeStrength + drawStrength + awayStrength
  homeStrength /= total
  drawStrength /= total
  awayStrength /= total
  
  const homePct = Math.round(homeStrength * 100)
  const drawPct = Math.round(drawStrength * 100)
  const awayPct = 100 - homePct - drawPct
  
  const scores = ['1-0', '2-1', '2-0', '1-1', '0-0', '3-1', '2-2', '3-0', '1-2', '0-1']
  const correctScores = scores.slice(0, 3).map((s, i) => ({
    score: s,
    prob: Math.round((30 - i * 8) * (0.7 + Math.random() * 0.3))
  }))
  
  const ouProb = 45 + Math.random() * 20
  const bttsProb = 40 + Math.random() * 25
  
  // Generate reasoning
  const reasoning = generateReasoning({
    homeTeam, awayTeam, league, isTopLeague, homeIsTop, awayIsTop,
    homePct, drawPct, awayPct, ouProb: Math.round(ouProb), bttsProb: Math.round(bttsProb)
  })
  
  return {
    winProbs: { home: homePct, draw: drawPct, away: awayPct },
    correctScores,
    overUnder: { over: Math.round(ouProb), under: 100 - Math.round(ouProb) },
    btts: { yes: Math.round(bttsProb), no: 100 - Math.round(bttsProb) },
    doubleChance: { 
      '1X': Math.round(homePct + drawPct * 0.8), 
      'X2': Math.round(awayPct + drawPct * 0.8), 
      '12': Math.round(homePct + awayPct) 
    },
    verdict: homePct > awayPct ? 'HOME' : awayPct > homePct ? 'AWAY' : 'DRAW',
    confidence: Math.max(homePct, drawPct, awayPct) > 50 ? 'High' : 'Medium',
    reasoning,
    isMock: true
  }
}

function generateReasoning({ homeTeam, awayTeam, league, isTopLeague, homeIsTop, awayIsTop, homePct, drawPct, awayPct, ouProb, bttsProb }) {
  const reasons = []
  const verdict = homePct > awayPct ? 'home win' : awayPct > homePct ? 'away win' : 'draw'
  
  // League context
  if (isTopLeague) {
    reasons.push(`<strong>${league}</strong> match — high quality, tight margins expected`)
  }
  
  // Team strength
  if (homeIsTop && awayIsTop) {
    reasons.push(`Two elite sides: <strong>${homeTeam}</strong> vs <strong>${awayTeam}</strong> — form and moments decide`)
  } else if (homeIsTop) {
    reasons.push(`<strong>${homeTeam}</strong> are heavy favorites with superior squad depth`)
  } else if (awayIsTop) {
    reasons.push(`<strong>${awayTeam}</strong> favored but face tough away test at <strong>${homeTeam}</strong>`)
  } else {
    reasons.push(`Evenly matched sides — <strong>${homeTeam}</strong> home advantage key`)
  }
  
  // Probability-based
  const maxProb = Math.max(homePct, drawPct, awayPct)
  if (maxProb > 55) {
    reasons.push(`Model gives <strong>${maxProb}%</strong> to ${verdict} — strong conviction`)
  } else if (maxProb > 45) {
    reasons.push(`Moderate lean to ${verdict} (<strong>${maxProb}%</strong>) — value in alternative markets`)
  } else {
    reasons.push(`Tight three-way market — <strong>Draw ${drawPct}%</strong> offers insurance`)
  }
  
  // Goals market
  if (ouProb > 55) {
    reasons.push(`<strong>Over 2.5 (${ouProb}%)</strong> — both sides score freely`)
  } else if (ouProb < 45) {
    reasons.push(`<strong>Under 2.5 (${100-ouProb}%)</strong> — tactical, cagey affair expected`)
  }
  
  // BTTS
  if (bttsProb > 55) {
    reasons.push(`<strong>BTTS Yes (${bttsProb}%)</strong> — defenses vulnerable, attacks potent`)
  } else if (bttsProb < 45) {
    reasons.push(`<strong>BTTS No (${100-bttsProb}%)</strong> — clean sheet likely for stronger side`)
  }
  
  return reasons
}

export default function Football() {
  const navigate = useNavigate()
  const [fixtures, setFixtures] = useState([])
  const [leagues, setLeagues] = useState([])
  const [selectedLeague, setSelectedLeague] = useState(null)
  const [selectedDate, setSelectedDate] = useState(today)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [showSearch, setShowSearch] = useState(false)
  const [loading, setLoading] = useState(false)
  const [liveMode, setLiveMode] = useState(false)
  const [predictions, setPredictions] = useState({}) // fixtureId -> prediction data
  const [analyzingMatch, setAnalyzingMatch] = useState(null) // fixtureId being analyzed
  const [showReasoning, setShowReasoning] = useState({}) // fixtureId -> boolean

  const loadFixtures = useCallback(async () => {
    setLoading(true)
    try {
      const data = await api.footballFixtures({
        date: selectedDate,
        league: selectedLeague,
        live: liveMode,
        timezone: 'Africa/Nairobi',
      })
      const matches = data.response || []
      setFixtures(matches)
      
      // Generate mock predictions for all matches immediately
      const mockPredictions = {}
      matches.forEach(f => {
        mockPredictions[f.fixture.id] = generateMockPrediction(f)
      })
      setPredictions(mockPredictions)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }, [selectedDate, selectedLeague, liveMode])

  const loadLeagues = async () => {
    try {
      const data = await api.footballLeagues()
      setLeagues(data.response || [])
    } catch (e) {
      console.error(e)
    }
  }

  const handleSearch = async (q) => {
    if (!q || q.length < 2) { setSearchResults([]); return }
    try {
      const data = await api.footballSearch(q)
      setSearchResults(data.response || [])
      setShowSearch(true)
    } catch (e) {
      console.error(e)
    }
  }

  const handleAIAnalyze = async (fixture) => {
    setAnalyzingMatch(fixture.fixture.id)
    try {
      const detail = await api.footballFixture(fixture.fixture.id)
      const response = await api.footballAnalyze({
        fixture: detail,
        h2h: detail.h2h,
        stats: detail.stats,
        odds: detail.odds,
        league: detail.league,
        teams: detail.teams,
      })
      // Parse AI response and update prediction
      const parsed = parseAIAnalysis(response.analysis)
      setPredictions(prev => ({
        ...prev,
        [fixture.fixture.id]: { ...prev[fixture.fixture.id], ...parsed, aiGenerated: true }
      }))
    } catch (e) {
      console.error('AI analysis failed:', e)
    } finally {
      setAnalyzingMatch(null)
    }
  }

  const parseAIAnalysis = (text) => {
    const result = {}
    // Parse win probabilities
    const winMatch = text.match(/Home Win:\s*(\d+)%.*?Draw:\s*(\d+)%.*?Away Win:\s*(\d+)%/is)
    if (winMatch) {
      result.winProbs = { home: parseInt(winMatch[1]), draw: parseInt(winMatch[2]), away: parseInt(winMatch[3]) }
    }
    // Parse correct scores
    const scoreMatches = text.matchAll(/(\d+-\d+)\s*\((\d+)%\)/g)
    const scores = []
    for (const m of scoreMatches) {
      scores.push({ score: m[1], prob: parseInt(m[2]) })
      if (scores.length >= 3) break
    }
    if (scores.length) result.correctScores = scores
    // Parse O/U
    const ouMatch = text.match(/Over\/Under 2\.5:\s*Over\s*(\d+)%\s*\/\s*Under\s*(\d+)%/i)
    if (ouMatch) result.overUnder = { over: parseInt(ouMatch[1]), under: parseInt(ouMatch[2]) }
    // Parse BTTS
    const bttsMatch = text.match(/BTTS.*?Yes\s*(\d+)%\s*\/\s*No\s*(\d+)%/i)
    if (bttsMatch) result.btts = { yes: parseInt(bttsMatch[1]), no: parseInt(bttsMatch[2]) }
    // Parse verdict
    const verdictMatch = text.match(/VERDICT:.*?(Home|Away|Draw).*?(High|Medium|Low)/i)
    if (verdictMatch) {
      result.verdict = verdictMatch[1].toUpperCase()
      result.confidence = verdictMatch[2]
    }
    return result
  }

  useEffect(() => { loadLeagues() }, [])
  useEffect(() => { loadFixtures() }, [loadFixtures])

  // Auto-refresh live matches every 60s
  useEffect(() => {
    if (!liveMode) return
    const interval = setInterval(loadFixtures, 60000)
    return () => clearInterval(interval)
  }, [liveMode, loadFixtures])

  const formatTime = (utcDate) => {
    const d = new Date(utcDate)
    return d.toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Nairobi' })
  }

  const formatDate = (utcDate) => {
    const d = new Date(utcDate)
    return d.toLocaleDateString('en-KE', { weekday: 'short', day: 'numeric', month: 'short' })
  }

  const getStatusInfo = (fixture) => {
    const short = fixture.fixture.status.short
    const long = fixture.fixture.status.long
    const elapsed = fixture.fixture.status.elapsed
    if (STATUS_LABELS[short]) return { ...STATUS_LABELS[short], elapsed }
    if (STATUS_LABELS[long]) return { ...STATUS_LABELS[long], elapsed }
    return { label: short, class: 'status-ns', elapsed }
  }

  const getLeagueColor = (leagueId) => LEAGUE_COLORS[leagueId] || { primary: '#1a2a4a', secondary: '#ffffff' }

  const getLogo = (team) => team?.logo || `https://images.sofascore.com/api/v1/team/image/${team?.id}` || `https://via.placeholder.com/40/1a2a4a/ffffff?text=${encodeURIComponent((team?.name || '??').slice(0, 2).toUpperCase())}`

  const goToCircle = () => navigate('/circles')

  // Group fixtures by league for better organization
  const groupedFixtures = fixtures.reduce((acc, fixture) => {
    const leagueId = fixture.league?.id || 0
    if (!acc[leagueId]) acc[leagueId] = []
    acc[leagueId].push(fixture)
    return acc
  }, {})

  const sortedLeagueIds = Object.keys(groupedFixtures).sort((a, b) => {
    // Prioritize major leagues
    const priority = { '7': 1, '11': 2, '25': 3, '35': 4, '17': 5, '572': 6, '573': 7 }
    return (priority[a] || 99) - (priority[b] || 99)
  })

  return (
    <div className="football-page">
      <header className="football-header">
        <div className="header-left">
          <div className="header-icon" style={{ background: 'linear-gradient(135deg, #0f6b3f 0%, #1a8c52 100%)' }}>
            <IconSoccer width={28} height={28} />
          </div>
          <div>
            <h1>Football Predictions</h1>
            <p className="header-subtitle">AI-powered match analysis • Forebet-style predictions</p>
          </div>
        </div>
        <div className="header-right">
          <button className="circle-link" onClick={goToCircle}>
            <IconArrowRight width={16} height={16} /> Football Circle
          </button>
        </div>
      </header>

      <div className="football-toolbar">
        <div className="toolbar-left">
          <div className="date-presets">
            <button className={selectedDate === today ? 'active' : ''} onClick={() => setSelectedDate(today)}>Today</button>
            <button className={selectedDate === tomorrow ? 'active' : ''} onClick={() => setSelectedDate(tomorrow)}>Tomorrow</button>
            <button className={selectedDate === in3days ? 'active' : ''} onClick={() => setSelectedDate(in3days)}>+3 Days</button>
            <button className={selectedDate === in7days ? 'active' : ''} onClick={() => setSelectedDate(in7days)}>+7 Days</button>
          </div>
          <div className="date-picker">
            <IconCalendar width={18} height={18} />
            <input type="date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)} />
          </div>
          <div className="league-filter">
            <select value={selectedLeague || ''} onChange={e => setSelectedLeague(e.target.value || null)}>
              <option value="">All Leagues</option>
              {leagues.map(l => (
                <option key={l.league.id} value={l.league.id}>
                  {LEAGUE_FLAGS[l.league.id] || '🏳️'} {l.league.name}
                </option>
              ))}
            </select>
            <IconChevronDown width={16} height={16} />
          </div>
          <label className="live-toggle">
            <input type="checkbox" checked={liveMode} onChange={e => setLiveMode(e.target.checked)} />
            <span className={liveMode ? 'live-on' : ''}>
              <span className="live-dot" />
              Live
            </span>
          </label>
        </div>
        <div className="toolbar-right">
          <div className="search-box">
            <IconSearch width={18} height={18} />
            <input
              type="text"
              placeholder="Search teams... (Arsenal, Chelsea, Gor Mahia)"
              value={searchQuery}
              onChange={e => { setSearchQuery(e.target.value); handleSearch(e.target.value) }}
              onFocus={() => setShowSearch(true)}
            />
            {showSearch && searchResults.length && (
              <div className="search-dropdown">
                {searchResults.slice(0, 8).map(t => (
                  <button key={t.team.id} className="search-result" onClick={() => { setSearchQuery(''); setShowSearch(false); setSelectedLeague(null); }}>
                    <img src={t.team.logo} alt={t.team.name} width={24} height={24} />
                    <span>{t.team.name}</span>
                    <small>{t.team.country}</small>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="football-loading">
          <IconSoccer width={32} height={32} className="spin" style={{ color: '#0f6b3f' }} />
          <p>Loading predictions...</p>
        </div>
      ) : fixtures.length === 0 ? (
        <div className="football-empty">
          <IconSoccer width={64} height={64} style={{ opacity: 0.4 }} />
          <h3>No matches found</h3>
          <p>No fixtures scheduled for this date/league combination</p>
          <button onClick={() => { setSelectedDate(new Date().toISOString().split('T')[0]); setSelectedLeague(null) }}>Today's Matches</button>
        </div>
      ) : (
        <div className="predictions-dashboard">
          {sortedLeagueIds.map(leagueId => {
            const leagueFixtures = groupedFixtures[leagueId]
            const firstFixture = leagueFixtures[0]
            const leagueInfo = firstFixture?.league
            const colors = getLeagueColor(parseInt(leagueId))
            
            return (
              <section key={leagueId} className="league-section" style={{ '--league-primary': colors.primary, '--league-secondary': colors.secondary }}>
                <header className="league-header">
                  <div className="league-badge" style={{ background: colors.primary }}>
                    <span className="league-flag">{LEAGUE_FLAGS[parseInt(leagueId)] || '🏳️'}</span>
                    <span className="league-name">{leagueInfo?.name || `League ${leagueId}`}</span>
                    {leagueInfo?.season && <span className="league-season">{leagueInfo.season}</span>}
                  </div>
                  <span className="match-count">{leagueFixtures.length} match{leagueFixtures.length !== 1 ? 'es' : ''}</span>
                </header>
                <div className="predictions-grid">
                  {leagueFixtures.map(fixture => {
                    const prediction = predictions[fixture.fixture.id] || generateMockPrediction(fixture)
                    const isAnalyzing = analyzingMatch === fixture.fixture.id
                    const isLive = ['1H', 'HT', '2H', 'ET', 'BT', 'P'].includes(fixture.fixture.status?.short)
                    const isFinished = ['Finished', 'FT', 'AET', 'PEN'].includes(fixture.fixture.status?.short) || fixture.fixture.status?.short === 'Finished'
                    const status = getStatusInfo(fixture)
                    const homeTeam = fixture.teams?.home || { name: 'Home', logo: null, id: null }
                    const awayTeam = fixture.teams?.away || { name: 'Away', logo: null, id: null }
                    const goals = fixture.goals || { home: null, away: null }
                    
                    return (
                      <article key={fixture.fixture.id} className={`prediction-card ${isLive ? 'live' : ''} ${isFinished ? 'finished' : ''}`} style={{ '--card-accent': colors.primary }}>
                        <div className="card-top">
                          <div className="match-time">
                            {isLive || isFinished ? (
                              <span className={`status-badge ${status.class}`}>
                                {status.label}
                                {status.elapsed && <span className="elapsed">{status.elapsed}'</span>}
                              </span>
                            ) : (
                              <span className="kickoff-time">{formatTime(fixture.fixture.date)}</span>
                            )}
                            <span className="match-date">{formatDate(fixture.fixture.date)}</span>
                          </div>
                          <button 
                            className="ai-analyze-btn"
                            onClick={(e) => { e.stopPropagation(); handleAIAnalyze(fixture) }}
                            disabled={isAnalyzing || prediction.aiGenerated}
                            title={prediction.aiGenerated ? 'AI analysis complete' : isAnalyzing ? 'Analyzing...' : 'Get AI Analysis'}
                          >
                            {isAnalyzing ? (
                              <IconZap width={16} height={16} className="spin" />
                            ) : prediction.aiGenerated ? (
                              <IconBrain width={16} height={16} style={{ color: '#0f6b3f' }} />
                            ) : (
                              <>
                                <IconBrain width={16} height={16} />
                                <span>AI</span>
                              </>
                            )}
                          </button>
                        </div>
                        
                        <div className="teams-row">
                          <div className="team home">
                            <img src={getLogo(homeTeam)} alt={homeTeam.name} className="team-logo" />
                            <span className="team-name">{homeTeam.name}</span>
                            {goals.home !== null && <span className="score">{goals.home}</span>}
                          </div>
                          <div className="vs-divider">
                            {isLive ? (
                              <span className="live-indicator" style={{ background: colors.primary }}>
                                <span className="pulse-dot" /> LIVE
                              </span>
                            ) : isFinished ? (
                              <span className="ft-badge">FT</span>
                            ) : (
                              <IconClock width={16} height={16} />
                            )}
                          </div>
                          <div className="team away">
                            {goals.away !== null && <span className="score">{goals.away}</span>}
                            <span className="team-name">{awayTeam.name}</span>
                            <img src={getLogo(awayTeam)} alt={awayTeam.name} className="team-logo" />
                          </div>
                        </div>

                        {/* Win Probabilities - Main Feature */}
                        <div className="win-probs">
                          <div className="prob-bar" style={{ '--home-color': '#10b981', '--draw-color': '#f59e0b', '--away-color': '#ef4444' }}>
                            <div 
                              className="prob-segment home" 
                              style={{ width: `${prediction.winProbs?.home || 0}%` }}
                              title={`Home Win: ${prediction.winProbs?.home || 0}%`}
                            >
                              {prediction.winProbs?.home > 15 && <span>{prediction.winProbs.home}%</span>}
                            </div>
                            <div 
                              className="prob-segment draw" 
                              style={{ width: `${prediction.winProbs?.draw || 0}%` }}
                              title={`Draw: ${prediction.winProbs?.draw || 0}%`}
                            >
                              {prediction.winProbs?.draw > 15 && <span>{prediction.winProbs.draw}%</span>}
                            </div>
                            <div 
                              className="prob-segment away" 
                              style={{ width: `${prediction.winProbs?.away || 0}%` }}
                              title={`Away Win: ${prediction.winProbs?.away || 0}%`}
                            >
                              {prediction.winProbs?.away > 15 && <span>{prediction.winProbs.away}%</span>}
                            </div>
                          </div>
                          <div className="prob-labels">
                            <span className="home">1</span>
                            <span className="draw">X</span>
                            <span className="away">2</span>
                          </div>
                        </div>

                        {/* Correct Score Predictions */}
                        <div className="correct-scores">
                          <span className="section-label">
                            <IconTarget width={14} height={14} /> Correct Score
                          </span>
                          <div className="score-pills">
                            {prediction.correctScores?.slice(0, 3).map((cs, i) => (
                              <span key={cs.score} className="score-pill" style={{ background: i === 0 ? 'var(--card-accent)' : 'var(--surface-2)' }}>
                                <span className="score-value">{cs.score}</span>
                                <span className="score-prob">{cs.prob}%</span>
                              </span>
                            ))}
                          </div>
                        </div>

                        {/* Key Markets */}
                        <div className="key-markets">
                          <div className="market">
                            <span className="market-label">
                              <IconTrendingUp width={14} height={14} /> O/U 2.5
                            </span>
                            <div className="market-probs">
                              <span className="over" title={`Over ${prediction.overUnder?.over || 0}%`}>
                                <IconArrowRight width={12} height={12} /> {prediction.overUnder?.over || 0}%
                              </span>
                              <span className="under" title={`Under ${prediction.overUnder?.under || 0}%`}>
                                {prediction.overUnder?.under || 0}% <IconArrowRight width={12} height={12} />
                              </span>
                            </div>
                          </div>
                          <div className="market">
                            <span className="market-label">
                              <IconAward width={14} height={14} /> BTTS
                            </span>
                            <div className="market-probs">
                              <span className="yes" title={`Yes ${prediction.btts?.yes || 0}%`}>
                                <IconArrowRight width={12} height={12} /> {prediction.btts?.yes || 0}%
                              </span>
                              <span className="no" title={`No ${prediction.btts?.no || 0}%`}>
                                {prediction.btts?.no || 0}% <IconArrowRight width={12} height={12} />
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Verdict Badge */}
                        {prediction.verdict && (
                          <div className="verdict-badge" style={{ background: colors.primary }}>
                            <span className="verdict-text">
                              {prediction.verdict === 'HOME' ? 'HOME WIN' : prediction.verdict === 'AWAY' ? 'AWAY WIN' : 'DRAW'}
                            </span>
                            <span className="confidence">{prediction.confidence} confidence</span>
                          </div>
                        )}

                        {/* Why this prediction - expandable */}
                        {prediction.reasoning && prediction.reasoning.length > 0 && (
                          <div className="prediction-reasoning">
                            <button className="reasoning-toggle" onClick={(e) => { e.stopPropagation(); setShowReasoning(prev => ({ ...prev, [fixture.fixture.id]: !prev[fixture.fixture.id] })) }}>
                              <IconBrain width={14} height={14} /> Why this prediction?
                              <IconChevronDown width={14} height={14} className={showReasoning[fixture.fixture.id] ? 'rotated' : ''} />
                            </button>
                            {showReasoning[fixture.fixture.id] && (
                              <div className="reasoning-content">
                                <ul>
                                  {prediction.reasoning.map((r, i) => (
                                    <li key={i} dangerouslySetInnerHTML={{ __html: r }} />
                                  ))}
                                </ul>
                                {prediction.isMock && (
                                  <p className="reasoning-disclaimer">
                                    <IconBrain width={12} height={12} /> AI-generated analysis available — click <strong>AI</strong> button for full Forebet-style breakdown
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </article>
                    )
                  })}
                </div>
              </section>
            )
          })}
        </div>
      )}

      <footer className="football-footer">
        <p>Data via <a href="https://rapidapi.com/api-sports/api/api-football" target="_blank" rel="noopener">API-Football</a> • AI Analysis powered by <strong>Gemini 3.5 Flash Lite</strong></p>
        <p>Join the <Link to="/circles">Football Circle</Link> for predictions, analysis & banter</p>
      </footer>
    </div>
  )
}
import { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { IconSearch, IconTrophy, IconCalendar, IconClock, IconFilter, IconChevronDown, IconChevronUp, IconSoccer, IconArrowRight, IconExternalLink, IconBrain, IconZap } from '../Icons'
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
  const [matchDetail, setMatchDetail] = useState(null)

  const loadFixtures = useCallback(async () => {
    setLoading(true)
    try {
      const data = await api.footballFixtures({
        date: selectedDate,
        league: selectedLeague,
        live: liveMode,
        timezone: 'Africa/Nairobi',
      })
      setFixtures(data.response || [])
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

  const openMatchDetail = async (fixtureId) => {
    try {
      const data = await api.footballFixture(fixtureId)
      setMatchDetail(data)
    } catch (e) {
      console.error(e)
    }
  }

  const closeMatchDetail = () => setMatchDetail(null)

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

  const goToCircle = (circleName) => {
    navigate(`/circles`)
    // Could also navigate to specific circle if we have ID mapping
  }

  if (matchDetail) {
    return (
      <div className="football-detail-overlay" onClick={closeMatchDetail}>
        <div className="football-detail" onClick={e => e.stopPropagation()}>
          <button className="close-btn" onClick={closeMatchDetail} aria-label="Close">
            <IconChevronDown width={24} height={24} />
          </button>
          <MatchDetailView match={matchDetail} onClose={closeMatchDetail} />
        </div>
      </div>
    )
  }

  return (
    <div className="football-page">
      <header className="football-header">
        <div className="header-left">
          <IconSoccer width={28} height={28} style={{ color: '#0f6b3f' }} />
          <h1>Football</h1>
        </div>
        <div className="header-right">
          <button className="circle-link" onClick={() => goToCircle('Football')}>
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
            <input
              type="date"
              value={selectedDate}
              onChange={e => setSelectedDate(e.target.value)}
            />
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
            <input
              type="checkbox"
              checked={liveMode}
              onChange={e => setLiveMode(e.target.checked)}
            />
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
        <div className="football-loading">Loading fixtures...</div>
      ) : fixtures.length === 0 ? (
        <div className="football-empty">
          <IconSoccer width={48} height={48} />
          <p>No matches found for this date/league</p>
          <button onClick={() => { setSelectedDate(new Date().toISOString().split('T')[0]); setSelectedLeague(null) }}>Today's Matches</button>
        </div>
      ) : (
        <div className="fixtures-list">
          {fixtures.map(fixture => (
            <FixtureCard
              key={fixture.fixture.id}
              fixture={fixture}
              formatTime={formatTime}
              formatDate={formatDate}
              getStatusInfo={getStatusInfo}
              onClick={() => openMatchDetail(fixture.fixture.id)}
            />
          ))}
        </div>
      )}

      <footer className="football-footer">
        <p>Data via <a href="https://rapidapi.com/api-sports/api/api-football" target="_blank" rel="noopener">API-Football</a> • Free tier: 100 requests/day</p>
        <p>Join the <Link to="/circles">Football Circle</Link> for predictions, analysis & banter</p>
      </footer>
    </div>
  )
}

function FixtureCard({ fixture, formatTime, formatDate, getStatusInfo, onClick }) {
  const { home, away, goals, fixture: fix, league } = fixture
  const status = getStatusInfo(fixture)
  const isLive = ['1H', 'HT', '2H', 'ET', 'BT', 'P'].includes(fix?.status?.short)
  const isFinished = ['Finished', 'FT', 'AET', 'PEN'].includes(fix?.status?.short) || fix?.status?.short === 'Finished'

  const getLogo = (team) => team?.logo || `https://via.placeholder.com/30/1a2a4a/ffffff?text=${encodeURIComponent((team?.name || '??').slice(0, 2).toUpperCase())}`
  const getName = (team) => team?.name || 'Unknown'
  const homeTeam = home || { name: 'Home', logo: null }
  const awayTeam = away || { name: 'Away', logo: null }

  return (
    <article className={`fixture-card ${isLive ? 'live' : ''} ${isFinished ? 'finished' : ''}`} onClick={onClick}>
      <div className="fixture-top">
        <div className="league-info">
          <span className="league-flag">{LEAGUE_FLAGS[league?.id] || '🏳️'}</span>
          <span className="league-name">{league?.name || 'Unknown League'}</span>
          {league?.season && <span className="league-season">{league.season}</span>}
        </div>
        <div className="fixture-status {status?.class || 'unknown'}">
          {status?.label || 'Unknown'}
          {status?.elapsed && <span className="elapsed">{status.elapsed}'</span>}
        </div>
      </div>
      <div className="fixture-teams">
        <div className="team home">
          <img src={getLogo(homeTeam)} alt={getName(homeTeam)} />
          <span className="team-name">{getName(homeTeam)}</span>
          {goals?.home !== null && <span className="score">{goals.home}</span>}
        </div>
        <div className="vs-divider">
          <IconClock width={14} height={14} />
          <span>{isLive || isFinished ? (status?.elapsed ? `${status.elapsed}'` : 'LIVE') : formatTime?.(fix?.date)}</span>
        </div>
        <div className="team away">
          {goals?.away !== null && <span className="score">{goals.away}</span>}
          <span className="team-name">{getName(awayTeam)}</span>
          <img src={getLogo(awayTeam)} alt={getName(awayTeam)} />
        </div>
      </div>
      {!isLive && !isFinished && (
        <div className="fixture-meta">
          <span>{formatDate(fix.date)}</span>
          {fix.venue?.name && <span>{fix.venue.name}, {fix.venue.city}</span>}
        </div>
      )}
      {isFinished && goals.home !== null && goals.away !== null && (
        <div className="fixture-result">
          {goals.home > goals.away ? (
            <>
              <span className="winner">HOME WIN</span>
              <span className="fulltime">FT: {goals.home} - {goals.away}</span>
            </>
          ) : goals.away > goals.home ? (
            <>
              <span className="winner">AWAY WIN</span>
              <span className="fulltime">FT: {goals.home} - {goals.away}</span>
            </>
          ) : (
            <>
              <span className="draw">DRAW</span>
              <span className="fulltime">FT: {goals.home} - {goals.away}</span>
            </>
          )}
        </div>
      )}
    </article>
  )
}

function MatchDetailView({ match, onClose }) {
  const { fixture, h2h, stats, odds, lineups, injuries, predictions } = match
  if (!fixture) return <div className="detail-loading">Loading match details...</div>

  const [activeTab, setActiveTab] = useState('overview')
  const [aiAnalysis, setAiAnalysis] = useState(null)
  const [analyzing, setAnalyzing] = useState(false)

  const tabs = [
    { id: 'overview', label: 'Overview', icon: <IconSoccer width={16} height={16} /> },
    { id: 'h2h', label: 'H2H', icon: <IconTrophy width={16} height={16} /> },
    { id: 'stats', label: 'Stats', icon: <IconCalendar width={16} height={16} /> },
    { id: 'odds', label: 'Odds', icon: <IconFilter width={16} height={16} /> },
    { id: 'lineups', label: 'Lineups', icon: <IconSearch width={16} height={16} /> },
    { id: 'predictions', label: 'Predictions', icon: <IconExternalLink width={16} height={16} /> },
    { id: 'ai', label: 'AI Analysis', icon: <IconBrain width={16} height={16} /> },
  ]

  const formatDate = (utcDate) => new Date(utcDate).toLocaleString('en-KE', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Nairobi' })

  const handleAnalyze = async () => {
    if (analyzing) return
    setAnalyzing(true)
    setAiAnalysis(null)
    try {
      const response = await api.footballAnalyze({
        fixture,
        h2h,
        stats,
        odds,
        league,
        teams: fixture?.teams,
      })
      setAiAnalysis(response.analysis)
    } catch (e) {
      console.error('AI analysis failed:', e)
      setAiAnalysis('⚠️ Analysis failed. Please try again.')
    } finally {
      setAnalyzing(false)
    }
  }
  const getLogo = (team) => team?.logo || `https://via.placeholder.com/50/1a2a4a/ffffff?text=${encodeURIComponent((team?.name || '??').slice(0, 2).toUpperCase())}`
  const getName = (team) => team?.name || 'Unknown'
  const homeTeam = fixture?.teams?.home || { name: 'Home', logo: null }
  const awayTeam = fixture?.teams?.away || { name: 'Away', logo: null }
  const goals = fixture?.goals || { home: null, away: null }
  const league = fixture?.league || { name: 'Unknown League', season: '' }
  const fix = fixture?.fixture || { date: null, venue: {}, status: { short: '', long: 'Unknown' } }

  return (
    <div className="match-detail">
      <header className="detail-header">
        <div className="detail-teams">
          <div className="team">
            <img src={getLogo(homeTeam)} alt={getName(homeTeam)} width={50} height={50} />
            <span>{getName(homeTeam)}</span>
          </div>
          <div className="score-large">
            {goals.home !== null ? `${goals.home} - ${goals.away}` : 'vs'}
          </div>
          <div className="team">
            <span>{getName(awayTeam)}</span>
            <img src={getLogo(awayTeam)} alt={getName(awayTeam)} width={50} height={50} />
          </div>
        </div>
        <div className="detail-meta">
          <span>{league.name} • {league.season}</span>
          <span>{fix.date ? formatDate(fix.date) : 'TBA'}</span>
          {fix.venue?.name && <span>{fix.venue.name}, {fix.venue.city}</span>}
          <span className={`status-badge ${fix.status?.short?.replace(/^\d/, '_$&') || 'unknown'}`}>{fix.status?.long || 'Unknown'}</span>
        </div>
      </header>

      <nav className="detail-tabs">
        {tabs.map(t => (
          <button key={t.id} className={activeTab === t.id ? 'active' : ''} onClick={() => setActiveTab(t.id)}>
            {t.icon} {t.label}
          </button>
        ))}
      </nav>

      <div className="detail-content">
        {activeTab === 'overview' && <OverviewTab fixture={fixture} />}
        {activeTab === 'h2h' && <H2HTab h2h={h2h} />}
        {activeTab === 'stats' && <StatsTab stats={stats} />}
        {activeTab === 'odds' && <OddsTab odds={odds} />}
        {activeTab === 'lineups' && <LineupsTab lineups={lineups} />}
        {activeTab === 'predictions' && <PredictionsTab predictions={predictions} />}
        {activeTab === 'ai' && <AIAnalysisTab match={match} analysis={aiAnalysis} analyzing={analyzing} onAnalyze={handleAnalyze} />}
      </div>

      <div className="detail-actions">
        <button onClick={onClose} className="btn-secondary">Close</button>
        {activeTab === 'ai' && !aiAnalysis && !analyzing && (
          <button onClick={handleAnalyze} className="btn-primary" disabled={analyzing}>
            <IconBrain width={16} height={16} /> Analyze with AI
          </button>
        )}
        {activeTab === 'ai' && analyzing && (
          <button className="btn-primary" disabled>
            <IconZap width={16} height={16} className="spin" /> Analyzing...
          </button>
        )}
        <a href={`https://www.google.com/search?q=${encodeURIComponent(fixture.teams.home.name + ' vs ' + fixture.teams.away.name)}`} target="_blank" rel="noopener" className="btn-secondary">
          <IconExternalLink width={16} height={16} /> More Analysis
        </a>
      </div>
    </div>
  )
}

function OverviewTab({ fixture }) {
  return (
    <div className="tab-panel">
      <div className="overview-grid">
        <div className="info-card">
          <h4>Match Info</h4>
          <p><strong>Referee:</strong> {fixture.fixture.referee || 'TBA'}</p>
          <p><strong>Venue:</strong> {fixture.fixture.venue?.name || 'TBA'}</p>
          <p><strong>City:</strong> {fixture.fixture.venue?.city || 'TBA'}</p>
          <p><strong>Round:</strong> {fixture.league.round || 'N/A'}</p>
        </div>
        <div className="info-card">
          <h4>Status</h4>
          <p><strong>{fixture.fixture.status.long}</strong></p>
          {fixture.fixture.status.elapsed && <p><strong>Elapsed:</strong> {fixture.fixture.status.elapsed}'</p>}
          {fixture.score?.halftime && <p><strong>HT:</strong> {fixture.score.halftime.home} - {fixture.score.halftime.away}</p>}
          {fixture.score?.fulltime && <p><strong>FT:</strong> {fixture.score.fulltime.home} - {fixture.score.fulltime.away}</p>}
          {fixture.score?.extratime && <p><strong>ET:</strong> {fixture.score.extratime.home} - {fixture.score.extratime.away}</p>}
          {fixture.score?.penalty && <p><strong>PEN:</strong> {fixture.score.penalty.home} - {fixture.score.penalty.away}</p>}
        </div>
      </div>
    </div>
  )
}

function H2HTab({ h2h }) {
  if (!h2h.length) return <div className="tab-panel empty">No head-to-head data</div>
  return (
    <div className="tab-panel">
      <div className="h2h-list">
        {h2h.slice(0, 10).map(m => (
          <div key={m.fixture.id} className="h2h-item">
            <span className="h2h-date">{new Date(m.fixture.date).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
            <div className="h2h-teams">
              <span>{m.teams.home.name}</span>
              <span className="h2h-score">{m.goals.home} - {m.goals.away}</span>
              <span>{m.teams.away.name}</span>
            </div>
            <span className="h2h-league">{m.league.name}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function StatsTab({ stats }) {
  if (!stats.length) return <div className="tab-panel empty">No statistics available</div>
  const teamStats = stats[0] // Usually array of 2 teams
  return (
    <div className="tab-panel">
      {teamStats?.statistics?.map(s => (
        <div key={s.type} className="stat-row">
          <span>{s.type}</span>
          <div className="stat-bars">
            <div className="stat-bar home" style={{ width: `${s.value?.home || 0}%` }}>{s.value?.home}</div>
            <div className="stat-bar away" style={{ width: `${s.value?.away || 0}%` }}>{s.value?.away}</div>
          </div>
        </div>
      ))}
    </div>
  )
}

function OddsTab({ odds }) {
  if (!odds.length) return <div className="tab-panel empty">No odds data</div>
  return (
    <div className="tab-panel">
      {odds.flatMap(b => b.bookmakers || []).slice(0, 5).map(b => (
        <div key={b.id} className="bookmaker-card">
          <h4>{b.name}</h4>
          {b.bets?.map(bet => (
            <div key={bet.name} className="bet-group">
              <strong>{bet.name}</strong>
              {bet.values?.map(v => (
                <span key={v.value} className="odd-value">{v.value} @ {v.odd}</span>
              ))}
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

function LineupsTab({ lineups }) {
  if (!lineups.length) return <div className="tab-panel empty">No lineups yet</div>
  return (
    <div className="tab-panel">
      {lineups.map(l => (
        <div key={l.team.id} className="lineup-team">
          <h4>{l.team.name} ({l.formation})</h4>
          <ul className="lineup-list">
            {l.startXI?.map(p => (
              <li key={p.player.id} className="starter">
                <span className="number">{p.player.number}</span>
                <span className="name">{p.player.name}</span>
                <span className="pos">{p.player.pos}</span>
              </li>
            ))}
            {l.substitutes?.map(p => (
              <li key={p.player.id} className="sub">
                <span className="number">{p.player.number}</span>
                <span className="name">{p.player.name}</span>
                <span className="pos">{p.player.pos}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

function PredictionsTab({ predictions }) {
  if (!predictions.length) return <div className="tab-panel empty">No predictions available</div>
  const p = predictions[0]
  return (
    <div className="tab-panel">
      <div className="prediction-card">
        {p.predictions?.winner && (
          <div className="pred-row"><strong>Winner:</strong> {p.predictions.winner.name || p.predictions.winner.comment}</div>
        )}
        {p.predictions?.win_or_draw && <div className="pred-row"><strong>Win or Draw:</strong> {p.predictions.win_or_draw}</div>}
        {p.predictions?.under_over && <div className="pred-row"><strong>Under/Over:</strong> {p.predictions.under_over}</div>}
        {p.predictions?.goals && <div className="pred-row"><strong>Goals:</strong> {p.predictions.goals}</div>}
        {p.predictions?.advice && <div className="pred-row advice"><strong>Advice:</strong> {p.predictions.advice}</div>}
        {p.predictions?.percent && (
          <div className="pred-percent">
            <div className="percent-bar home" style={{ width: `${p.predictions.percent.home}%` }}>{p.predictions.percent.home}%</div>
            <div className="percent-bar draw" style={{ width: `${p.predictions.percent.draw}%` }}>{p.predictions.percent.draw}%</div>
            <div className="percent-bar away" style={{ width: `${p.predictions.percent.away}%` }}>{p.predictions.percent.away}%</div>
          </div>
        )}
      </div>
    </div>
  )
}

function AIAnalysisTab({ match, analysis, analyzing, onAnalyze }) {
  const { fixture, h2h, stats, odds } = match
  if (!fixture) return <div className="tab-panel empty">No match data</div>

  return (
    <div className="tab-panel ai-analysis">
      {analyzing && (
        <div className="analyzing-state">
          <IconZap width={32} height={32} className="spin" style={{ color: '#f59e0b' }} />
          <p>Analyzing match with AI...</p>
          <p className="hint">Gemini 1.5 Flash is generating Forebet-style analysis</p>
        </div>
      )}
      {!analyzing && !analysis && (
        <div className="analysis-ready">
          <IconBrain width={48} height={48} style={{ color: '#0f6b3f', opacity: 0.6 }} />
          <h4>AI Match Analysis</h4>
          <p>Get Forebet-style predictions powered by Gemini AI</p>
          <ul className="analysis-features">
            <li>Win/Draw/Win probabilities (Poisson-style)</li>
            <li>Correct score predictions (top 3)</li>
            <li>Over/Under 2.5, BTTS, Double Chance</li>
            <li>Value bets (if odds available)</li>
            <li>Key factors & risk flags</li>
            <li>Final verdict with confidence</li>
          </ul>
          <button onClick={onAnalyze} className="btn-primary">
            <IconBrain width={16} height={16} /> Generate Analysis
          </button>
        </div>
      )}
      {analysis && (
        <div className="analysis-result">
          <div className="analysis-header">
            <IconBrain width={20} height={20} style={{ color: '#0f6b3f' }} />
            <span>AI Analysis Complete</span>
          </div>
          <pre className="analysis-text">{analysis}</pre>
          <button onClick={onAnalyze} className="btn-secondary">Regenerate</button>
        </div>
      )}
    </div>
  )
}
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth'
import { Avatar, CardsSkeleton, EmptyState, useToast } from '../ui'
import { COUNTIES, INTERESTS, AGE_LABELS } from '../constants'
import { IconUsers } from '../Icons'

export default function Brothers() {
  const { user } = useAuth()
  const { error } = useToast()

  const [county, setCounty] = useState(user?.county || 'My county')
  const [interest, setInterest] = useState('All')
  const [q, setQ] = useState('')
  const [members, setMembers] = useState([])
  const [totals, setTotals] = useState({})
  const [loading, setLoading] = useState(true)

  const mine = county === 'My county'
  const countyFilter = mine ? (user?.county || '') : county === 'All counties' ? '' : county

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const { members, totals } = await api.directory({
        county: countyFilter,
        interest,
        q: q.trim()
      })
      setMembers(members)
      setTotals(totals)
    } catch (err) {
      error(err.message)
    } finally {
      setLoading(false)
    }
  }, [countyFilter, interest, q, error])

  useEffect(() => {
    const t = setTimeout(load, q ? 300 : 0)
    return () => clearTimeout(t)
  }, [load, q])

  const kenyaTotal = Object.values(totals).reduce((a, b) => a + b, 0)
  const myCountyCount = user?.county ? (totals[user.county] || 0) : 0

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">Brothers</h1>
          <p className="muted small">
            {myCountyCount > 0
              ? `${myCountyCount} brother${myCountyCount === 1 ? '' : 's'} in ${user.county} · ${kenyaTotal} across Kenya.`
              : `${kenyaTotal} brothers across Kenya.`}
          </p>
        </div>
      </div>

      <div className="filters">
        <div className="filter-row">
          <select value={county} onChange={(e) => setCounty(e.target.value)} className="filter-select" aria-label="County">
            <option value="My county">My county{user?.county ? ` (${user.county})` : ''}</option>
            <option value="All counties">All counties</option>
            {COUNTIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={interest} onChange={(e) => setInterest(e.target.value)} className="filter-select" aria-label="Interest">
            <option value="All">All interests</option>
            {INTERESTS.map((i) => <option key={i} value={i}>{i}</option>)}
          </select>
        </div>
        <input
          className="filter-search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search brothers by name or county…"
          aria-label="Search brothers"
        />
      </div>

      <p className="muted small note-line">Every brother here is 18 and over. Young men and adult men share the same space.</p>

      {loading ? (
        <CardsSkeleton count={9} />
      ) : members.length === 0 ? (
        <EmptyState icon={<IconUsers width={26} height={26} />} title="No brothers match yet">
          Try another county or interest — or be the one to start a circle here and draw men in.
        </EmptyState>
      ) : (
        <div className="member-grid">
          {members.map((m) => (
            <div className="member-card" key={m.id}>
              <div className="member-top">
                <Avatar name={m.fullName} color={m.avatarColor} size={48} photo={m.avatarUrl} />
                <div className="member-id">
                  <div className="member-name">
                    <span>{m.fullName}</span>
                    {m.isDemo && <span className="badge badge-demo">demo</span>}
                  </div>
                  <div className="muted small">{m.county || 'Kenya'} · {AGE_LABELS[m.ageGroup] || 'Member'}</div>
                </div>
              </div>
              {m.interests?.length > 0 && (
                <div className="member-tags">
                  {m.interests.slice(0, 3).map((i) => <span className="badge badge-soft" key={i}>{i}</span>)}
                </div>
              )}
              {m.bio && <p className="member-bio">{m.bio}</p>}
              <Link className="member-link" to={`/feed?authorId=${m.id}`}>See his posts →</Link>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

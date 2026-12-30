import { useCallback, useEffect, useState } from 'react'
import { api } from '../api'
import { useAuth } from '../auth'
import { Spinner, EmptyState, Chip, timeAgo, useToast } from '../ui'
import { IconShield, IconFlag, IconUser, IconLock } from '../Icons'

const STAT_META = [
  ['members', 'Active members'],
  ['posts', 'Live posts'],
  ['groups', 'Circles'],
  ['events', 'Upcoming events'],
  ['openReports', 'Open reports'],
  ['verifiedEmails', 'Verified emails']
]

export default function Admin() {
  const { user } = useAuth()
  const { error, success } = useToast()
  const [tab, setTab] = useState('reports')
  const [stats, setStats] = useState(null)
  const [reports, setReports] = useState([])
  const [users, setUsers] = useState([])
  const [filter, setFilter] = useState('open')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [s, r, u] = await Promise.all([
        api.adminStats(),
        api.adminReports({ status: filter }),
        api.adminUsers({})
      ])
      setStats(s); setReports(r.reports); setUsers(u.users)
    } catch (err) { error(err.message) } finally { setLoading(false) }
  }, [filter, error])

  useEffect(() => { load() }, [load])

  const act = async (report, action, status) => {
    try {
      await api.adminUpdateReport(report.id, { action, status })
      success(`Report marked ${status}.`)
      load()
    } catch (err) { error(err.message) }
  }

  const setUser = async (u, patch) => {
    try {
      const { user: updated } = await api.adminUpdateUser(u.id, patch)
      setUsers((list) => list.map((x) => x.id === u.id ? updated : x))
      success('Member updated.')
    } catch (err) { error(err.message) }
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title"><IconShield width={22} height={22} /> Moderation</h1>
          <p className="muted small">Keep MoK safe. You are signed in as {user?.role}.</p>
        </div>
      </div>

      {stats && (
        <div className="stat-grid">
          {STAT_META.map(([k, label]) => (
            <div className="stat" key={k}><strong>{stats[k]}</strong><span>{label}</span></div>
          ))}
        </div>
      )}

      <div className="tabs">
        <button className={`tab ${tab === 'reports' ? 'tab-on' : ''}`} onClick={() => setTab('reports')}>
          <IconFlag width={16} height={16} /> Reports ({reports.length})
        </button>
        <button className={`tab ${tab === 'members' ? 'tab-on' : ''}`} onClick={() => setTab('members')}>
          <IconUser width={16} height={16} /> Members ({users.length})
        </button>
      </div>

      {loading ? <Spinner /> : tab === 'reports' ? (
        <>
          <div className="filter-row wrap">
            {['open', 'reviewing', 'resolved', 'dismissed', 'all'].map((s) => (
              <Chip key={s} active={filter === s} onClick={() => setFilter(s)}>{s}</Chip>
            ))}
          </div>

          {reports.length === 0 ? (
            <EmptyState title="Nothing to review">No reports match this filter. The community is calm.</EmptyState>
          ) : (
            <div className="report-list">
              {reports.map((r) => (
                <article className="report-card" key={r.id}>
                  <div className="report-top">
                    <span className={`badge ${r.status === 'open' ? 'badge-danger' : 'badge-muted'}`}>{r.status}</span>
                    <strong>{r.reason}</strong>
                    <span className="muted small">· {r.target_type} · {timeAgo(r.created_at)}</span>
                  </div>
                  {r.preview && (
                    <div className="report-preview">
                      <div className="muted small">{r.preview.label}</div>
                      <p>{r.preview.content}</p>
                    </div>
                  )}
                  {r.details && <p className="muted small">Reporter note: {r.details}</p>}
                  <div className="report-actions">
                    <button className="btn btn-ghost btn-sm" onClick={() => act(r, 'none', 'dismissed')}>Dismiss</button>
                    <button className="btn btn-outline btn-sm" onClick={() => act(r, 'hide', 'resolved')}>Hide content</button>
                    <button className="btn btn-outline btn-sm" onClick={() => act(r, 'warn', 'resolved')}>Warn member</button>
                    <button className="btn btn-danger btn-sm" onClick={() => act(r, 'suspend', 'resolved')}>Suspend</button>
                    <button className="btn btn-danger btn-sm" onClick={() => act(r, 'ban', 'resolved')}>Ban</button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="member-table">
          <div className="member-row member-head">
            <span>Member</span><span>County</span><span>Age space</span><span>Role</span><span>Status</span><span>Action</span>
          </div>
          {users.map((u) => (
            <div className="member-row" key={u.id}>
              <span className="member-name">{u.fullName}<small className="muted">{u.email}</small></span>
              <span>{u.county || '—'}</span>
              <span>{u.ageGroup}</span>
              <span>{u.role}</span>
              <span className={`status-${u.status}`}>{u.status}</span>
              <span className="member-actions">
                {u.status === 'active'
                  ? <button className="btn btn-ghost btn-sm" onClick={() => setUser(u, { status: 'suspended' })}>Suspend</button>
                  : <button className="btn btn-outline btn-sm" onClick={() => setUser(u, { status: 'active' })}>Reactivate</button>}
                {user?.role === 'admin' && u.role === 'member' &&
                  <button className="btn btn-ghost btn-sm" onClick={() => setUser(u, { role: 'moderator' })}><IconLock width={14} height={14} /> Make mod</button>}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

import { useCallback, useEffect, useState } from 'react'
import { api } from '../api'
import { useAuth } from '../auth'
import { Spinner, EmptyState, Chip, Modal, timeAgo, formatDate, formatTime, useToast } from '../ui'
import {
  IconShield, IconFlag, IconUser, IconLock, IconPlus, IconTrash,
  IconCircles, IconCalendar, IconChat, IconBell, IconCheck, IconSearch
} from '../Icons'
import { COUNTIES, INTERESTS } from '../constants'

const STAT_META = [
  ['members', 'Active members'],
  ['posts', 'Live posts'],
  ['groups', 'Circles'],
  ['events', 'Upcoming events'],
  ['openReports', 'Open reports'],
  ['verifiedEmails', 'Verified emails']
]

const AUDIENCES = [
  { value: 'all', label: 'Everyone' },
  { value: 'young', label: 'Young men (18–25)' },
  { value: 'adult', label: 'Adult men (26+)' }
]

export default function Admin() {
  const { user } = useAuth()
  const { error } = useToast()
  const [tab, setTab] = useState('reports')
  const [stats, setStats] = useState(null)

  const loadStats = useCallback(async () => {
    try { setStats(await api.adminStats()) } catch (err) { error(err.message) }
  }, [error])

  useEffect(() => { loadStats() }, [loadStats])

  const tabs = [
    ['reports', 'Reports', IconFlag],
    ['members', 'Members', IconUser],
    ['circles', 'Circles', IconCircles],
    ['meetups', 'Meetups', IconCalendar],
    ['safety', 'Safety', IconShield],
    ['content', 'Content', IconChat],
    ['announce', 'Announce', IconBell]
  ]

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title"><IconShield width={22} height={22} /> Community admin</h1>
          <p className="muted small">
            Run MoK from here — no code needed. Signed in as {user?.role}.
          </p>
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
        {tabs.map(([key, label, Icon]) => (
          <button key={key} className={`tab ${tab === key ? 'tab-on' : ''}`} onClick={() => setTab(key)}>
            <Icon width={16} height={16} /> {label}
          </button>
        ))}
      </div>

      {tab === 'reports' && <ReportsTab onChange={loadStats} />}
      {tab === 'members' && <MembersTab onChange={loadStats} />}
      {tab === 'circles' && <CirclesTab onChange={loadStats} />}
      {tab === 'meetups' && <MeetupsTab onChange={loadStats} />}
      {tab === 'safety' && <SafetyTab />}
      {tab === 'content' && <ContentTab onChange={loadStats} />}
      {tab === 'announce' && <AnnounceTab onChange={loadStats} />}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  Reports                                                            */
/* ------------------------------------------------------------------ */

function ReportsTab({ onChange }) {
  const { error, success } = useToast()
  const [reports, setReports] = useState([])
  const [filter, setFilter] = useState('open')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try { const r = await api.adminReports({ status: filter }); setReports(r.reports) }
    catch (err) { error(err.message) } finally { setLoading(false) }
  }, [filter, error])

  useEffect(() => { load() }, [load])

  const act = async (report, action, status) => {
    try {
      await api.adminUpdateReport(report.id, { action, status })
      success(`Report marked ${status}.`)
      load()
      onChange?.()
    } catch (err) { error(err.message) }
  }

  if (loading) return <Spinner />

  return (
    <>
      <div className="filter-row wrap">
        {['open', 'reviewing', 'resolved', 'dismissed', 'all'].map((s) => (
          <Chip key={s} active={filter === s} onClick={() => setFilter(s)}>{s}</Chip>
        ))}
      </div>

      {reports.length === 0 ? (
        <EmptyState title="Nothing to review">No reports match this filter.</EmptyState>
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
  )
}

/* ------------------------------------------------------------------ */
/*  Members                                                            */
/* ------------------------------------------------------------------ */

function MembersTab({ onChange }) {
  const { user } = useAuth()
  const { error, success } = useToast()
  const [users, setUsers] = useState([])
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try { const r = await api.adminUsers(q ? { q } : {}); setUsers(r.users) }
    catch (err) { error(err.message) } finally { setLoading(false) }
  }, [q, error])

  useEffect(() => { load() }, [load])

  const setUser = async (u, patch) => {
    try {
      const { user: updated } = await api.adminUpdateUser(u.id, patch)
      setUsers((list) => list.map((x) => x.id === u.id ? updated : x))
      success('Member updated.')
      onChange?.()
    } catch (err) { error(err.message) }
  }

  return (
    <>
      <div className="filter-row wrap">
        <div className="search-inline">
          <IconSearch width={18} height={18} />
          <input
            placeholder="Search name or email…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </div>

      {loading ? <Spinner /> : users.length === 0 ? (
        <EmptyState title="No members found">Try a different search.</EmptyState>
      ) : (
        <div className="member-table">
          <div className="member-row member-head">
            <span>Member</span><span>County</span><span>Age space</span><span>Role</span><span>Status</span><span>Action</span>
          </div>
          {users.map((u) => (
            <div className="member-row" key={u.id}>
              <span className="member-name">
                {u.fullName}{u.isFounding && <small className="muted">Founding member</small>}
                <small className="muted">{u.email}</small>
              </span>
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
                {user?.role === 'admin' && u.role === 'moderator' &&
                  <button className="btn btn-ghost btn-sm" onClick={() => setUser(u, { role: 'member' })}>Remove mod</button>}
              </span>
            </div>
          ))}
        </div>
      )}
    </>
  )
}

/* ------------------------------------------------------------------ */
/*  Circles                                                            */
/* ------------------------------------------------------------------ */

function CirclesTab({ onChange }) {
  const { error, success } = useToast()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [edit, setEdit] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try { const r = await api.adminGroups(); setRows(r.groups) }
    catch (err) { error(err.message) } finally { setLoading(false) }
  }, [error])

  useEffect(() => { load() }, [load])

  const save = async () => {
    if (!edit.name.trim()) return error('Give the circle a name.')
    setBusy(true)
    try {
      const payload = {
        name: edit.name, description: edit.description, county: edit.county,
        interest: edit.interest, audience: edit.audience, minAge: Number(edit.minAge) || 18
      }
      if (edit.id) await api.adminUpdateGroup(edit.id, payload)
      else await api.adminCreateGroup(payload)
      success(edit.id ? 'Circle updated.' : 'Circle created.')
      setEdit(null); load(); onChange?.()
    } catch (err) { error(err.message) } finally { setBusy(false) }
  }

  const remove = async (g) => {
    if (!window.confirm(`Delete "${g.name}"? Members will be removed from it.`)) return
    try { await api.adminDeleteGroup(g.id); success('Circle deleted.'); load(); onChange?.() }
    catch (err) { error(err.message) }
  }

  return (
    <>
      <div className="filter-row wrap">
        <button className="btn btn-primary btn-sm" onClick={() => setEdit(blankCircle())}>
          <IconPlus width={16} height={16} /> New circle
        </button>
        <span className="muted small">{rows.length} circles</span>
      </div>

      {loading ? <Spinner /> : rows.length === 0 ? (
        <EmptyState title="No circles yet">Create the first one.</EmptyState>
      ) : (
        <div className="report-list">
          {rows.map((g) => (
            <article className="report-card" key={g.id}>
              <div className="report-top">
                <strong>{g.name}</strong>
                <span className="muted small">· {g.county} · {g.interest} · {g.audience}</span>
              </div>
              <p className="muted small">{g.description || 'No description.'}</p>
              <div className="report-actions">
                <span className="muted small" style={{ alignSelf: 'center' }}>
                  {g.memberCount} members · {g.postCount} posts
                </span>
                <button className="btn btn-outline btn-sm" onClick={() => setEdit({ ...g, minAge: g.minAge })}>Edit</button>
                <button className="btn btn-danger btn-sm" onClick={() => remove(g)}><IconTrash width={14} height={14} /> Delete</button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={!!edit}
        onClose={() => setEdit(null)}
        title={edit?.id ? 'Edit circle' : 'New circle'}
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setEdit(null)}>Cancel</button>
            <button className="btn btn-primary" disabled={busy} onClick={save}>
              {edit?.id ? 'Save changes' : 'Create circle'}
            </button>
          </>
        }
      >
        {edit && (
          <>
            <label className="field">
              <span>Name</span>
              <input value={edit.name} maxLength={120} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
            </label>
            <label className="field">
              <span>Description</span>
              <textarea rows={3} value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} />
            </label>
            <div className="field-row">
              <label className="field">
                <span>County</span>
                <select value={edit.county} onChange={(e) => setEdit({ ...edit, county: e.target.value })}>
                  <option value="National">National</option>
                  {COUNTIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              <label className="field">
                <span>Topic</span>
                <select value={edit.interest} onChange={(e) => setEdit({ ...edit, interest: e.target.value })}>
                  {['General', ...INTERESTS].map((i) => <option key={i} value={i}>{i}</option>)}
                </select>
              </label>
            </div>
            <div className="field-row">
              <label className="field">
                <span>Who can join</span>
                <select value={edit.audience} onChange={(e) => setEdit({ ...edit, audience: e.target.value })}>
                  {AUDIENCES.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
                </select>
              </label>
              <label className="field">
                <span>Minimum age</span>
                <input type="number" min={18} value={edit.minAge} onChange={(e) => setEdit({ ...edit, minAge: e.target.value })} />
              </label>
            </div>
          </>
        )}
      </Modal>
    </>
  )
}

function blankCircle() {
  return { id: null, name: '', description: '', county: 'National', interest: 'General', audience: 'all', minAge: 18 }
}

/* ------------------------------------------------------------------ */
/*  Meetups                                                            */
/* ------------------------------------------------------------------ */

function MeetupsTab({ onChange }) {
  const { error, success } = useToast()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [edit, setEdit] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try { const r = await api.adminEvents(); setRows(r.events) }
    catch (err) { error(err.message) } finally { setLoading(false) }
  }, [error])

  useEffect(() => { load() }, [load])

  const save = async () => {
    if (!edit.title.trim()) return error('Give the meetup a title.')
    if (!edit.startsAt) return error('Pick a date and time.')
    setBusy(true)
    try {
      const payload = {
        title: edit.title, description: edit.description, county: edit.county,
        location: edit.location, startsAt: edit.startsAt,
        maxAttendees: Number(edit.maxAttendees) || 0, cost: edit.cost
      }
      if (edit.id) await api.adminUpdateEvent(edit.id, payload)
      else await api.adminCreateEvent(payload)
      success(edit.id ? 'Meetup updated.' : 'Meetup created.')
      setEdit(null); load(); onChange?.()
    } catch (err) { error(err.message) } finally { setBusy(false) }
  }

  const setStatus = async (ev, status) => {
    try { await api.adminUpdateEvent(ev.id, { status }); success(`Meetup ${status}.`); load() }
    catch (err) { error(err.message) }
  }

  const remove = async (ev) => {
    if (!window.confirm(`Delete "${ev.title}"?`)) return
    try { await api.adminDeleteEvent(ev.id); success('Meetup deleted.'); load(); onChange?.() }
    catch (err) { error(err.message) }
  }

  return (
    <>
      <div className="filter-row wrap">
        <button className="btn btn-primary btn-sm" onClick={() => setEdit(blankEvent())}>
          <IconPlus width={16} height={16} /> New meetup
        </button>
      </div>

      {loading ? <Spinner /> : rows.length === 0 ? (
        <EmptyState title="No meetups yet">Create the first one.</EmptyState>
      ) : (
        <div className="report-list">
          {rows.map((ev) => (
            <article className="report-card" key={ev.id}>
              <div className="report-top">
                <span className={`badge ${ev.status === 'cancelled' ? 'badge-danger' : 'badge-muted'}`}>{ev.status}</span>
                <strong>{ev.title}</strong>
                <span className="muted small">· {ev.county} · {ev.attendeeCount} going</span>
              </div>
              <p className="muted small">
                {formatDate(ev.startsAt)} at {formatTime(ev.startsAt)} · {ev.location || 'Location TBC'} · {ev.cost}
              </p>
              <div className="report-actions">
                <button className="btn btn-outline btn-sm" onClick={() => setEdit({ ...ev })}>Edit</button>
                {ev.status === 'published'
                  ? <button className="btn btn-ghost btn-sm" onClick={() => setStatus(ev, 'cancelled')}>Cancel</button>
                  : <button className="btn btn-ghost btn-sm" onClick={() => setStatus(ev, 'published')}>Republish</button>}
                <button className="btn btn-danger btn-sm" onClick={() => remove(ev)}><IconTrash width={14} height={14} /> Delete</button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={!!edit}
        onClose={() => setEdit(null)}
        title={edit?.id ? 'Edit meetup' : 'New meetup'}
        wide
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setEdit(null)}>Cancel</button>
            <button className="btn btn-primary" disabled={busy} onClick={save}>
              {edit?.id ? 'Save changes' : 'Create meetup'}
            </button>
          </>
        }
      >
        {edit && (
          <>
            <label className="field">
              <span>Title</span>
              <input value={edit.title} maxLength={140} onChange={(e) => setEdit({ ...edit, title: e.target.value })} />
            </label>
            <label className="field">
              <span>Description</span>
              <textarea rows={3} value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} />
            </label>
            <div className="field-row">
              <label className="field">
                <span>County</span>
                <select value={edit.county} onChange={(e) => setEdit({ ...edit, county: e.target.value })}>
                  <option value="National">National / Online</option>
                  {COUNTIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              <label className="field">
                <span>Venue / meeting point</span>
                <input value={edit.location} maxLength={140} onChange={(e) => setEdit({ ...edit, location: e.target.value })} />
              </label>
            </div>
            <div className="field-row">
              <label className="field">
                <span>Date &amp; time</span>
                <input type="datetime-local" value={edit.startsAt} onChange={(e) => setEdit({ ...edit, startsAt: e.target.value })} />
              </label>
              <label className="field">
                <span>Max attendees</span>
                <input type="number" min={0} value={edit.maxAttendees} onChange={(e) => setEdit({ ...edit, maxAttendees: e.target.value })} />
              </label>
              <label className="field">
                <span>Cost</span>
                <input value={edit.cost} maxLength={40} onChange={(e) => setEdit({ ...edit, cost: e.target.value })} />
              </label>
            </div>
          </>
        )}
      </Modal>
    </>
  )
}

function blankEvent() {
  return {
    id: null, title: '', description: '', county: 'National', location: '',
    startsAt: '', maxAttendees: 30, cost: 'Free'
  }
}

/* ------------------------------------------------------------------ */
/*  Safety & wellness resources                                        */
/* ------------------------------------------------------------------ */

function SafetyTab() {
  const { error, success } = useToast()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [edit, setEdit] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try { const r = await api.adminResources(); setRows(r.resources) }
    catch (err) { error(err.message) } finally { setLoading(false) }
  }, [error])

  useEffect(() => { load() }, [load])

  const save = async () => {
    if (!edit.title.trim()) return error('Give the resource a title.')
    setBusy(true)
    try {
      const payload = {
        title: edit.title, category: edit.category, body: edit.body,
        contact: edit.contact, isCrisis: !!edit.isCrisis
      }
      if (edit.id) await api.adminUpdateResource(edit.id, payload)
      else await api.adminCreateResource(payload)
      success(edit.id ? 'Resource updated.' : 'Resource added.')
      setEdit(null); load()
    } catch (err) { error(err.message) } finally { setBusy(false) }
  }

  const remove = async (r) => {
    if (!window.confirm(`Delete "${r.title}"?`)) return
    try { await api.adminDeleteResource(r.id); success('Resource deleted.'); load() }
    catch (err) { error(err.message) }
  }

  return (
    <>
      <p className="muted small">
        Crisis lines and wellbeing guidance shown on the Support page. Mark emergency contacts as crisis.
      </p>
      <div className="filter-row wrap">
        <button className="btn btn-primary btn-sm" onClick={() => setEdit(blankResource())}>
          <IconPlus width={16} height={16} /> New resource
        </button>
        <span className="muted small">{rows.length} resources</span>
      </div>

      {loading ? <Spinner /> : rows.length === 0 ? (
        <EmptyState title="No resources yet">Add crisis and wellbeing guidance.</EmptyState>
      ) : (
        <div className="report-list">
          {rows.map((r) => (
            <article className="report-card" key={r.id}>
              <div className="report-top">
                {r.isCrisis && <span className="badge badge-danger">Crisis</span>}
                <strong>{r.title}</strong>
                <span className="muted small">· {r.category}</span>
              </div>
              <p className="muted small">{r.body?.slice(0, 220)}</p>
              {r.contact && <p className="muted small"><strong>Contact:</strong> {r.contact}</p>}
              <div className="report-actions">
                <button className="btn btn-outline btn-sm" onClick={() => setEdit({ ...r })}>Edit</button>
                <button className="btn btn-danger btn-sm" onClick={() => remove(r)}><IconTrash width={14} height={14} /> Delete</button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={!!edit}
        onClose={() => setEdit(null)}
        title={edit?.id ? 'Edit resource' : 'New resource'}
        wide
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setEdit(null)}>Cancel</button>
            <button className="btn btn-primary" disabled={busy} onClick={save}>
              {edit?.id ? 'Save changes' : 'Add resource'}
            </button>
          </>
        }
      >
        {edit && (
          <>
            <label className="field">
              <span>Title</span>
              <input value={edit.title} maxLength={140} onChange={(e) => setEdit({ ...edit, title: e.target.value })} />
            </label>
            <div className="field-row">
              <label className="field">
                <span>Category</span>
                <select value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })}>
                  {['Crisis', 'Wellness', 'Family', 'Business', 'Legal', 'Other'].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Contact / phone (optional)</span>
                <input value={edit.contact} maxLength={300} onChange={(e) => setEdit({ ...edit, contact: e.target.value })} />
              </label>
            </div>
            <label className="field">
              <span>Body</span>
              <textarea rows={5} value={edit.body} onChange={(e) => setEdit({ ...edit, body: e.target.value })} />
            </label>
            <label className="field-row" style={{ alignItems: 'center' }}>
              <input
                type="checkbox"
                style={{ width: 'auto' }}
                checked={!!edit.isCrisis}
                onChange={(e) => setEdit({ ...edit, isCrisis: e.target.checked })}
              />
              <span>This is an emergency / crisis resource</span>
            </label>
          </>
        )}
      </Modal>
    </>
  )
}

function blankResource() {
  return { id: null, title: '', category: 'Wellness', body: '', contact: '', isCrisis: false }
}

/* ------------------------------------------------------------------ */
/*  Content moderation                                                 */
/* ------------------------------------------------------------------ */

function ContentTab({ onChange }) {
  const { error, success } = useToast()
  const [posts, setPosts] = useState([])
  const [status, setStatus] = useState('visible')
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try { const r = await api.adminContent({ status, q }); setPosts(r.posts) }
    catch (err) { error(err.message) } finally { setLoading(false) }
  }, [status, q, error])

  useEffect(() => { load() }, [load])

  const setPost = async (post, next) => {
    try {
      await api.adminUpdateContent(post.id, { status: next })
      success(`Post marked ${next}.`)
      load()
      onChange?.()
    } catch (err) { error(err.message) }
  }

  return (
    <>
      <div className="filter-row wrap">
        {['visible', 'hidden', 'removed', 'all'].map((s) => (
          <Chip key={s} active={status === s} onClick={() => setStatus(s)}>{s}</Chip>
        ))}
        <div className="search-inline">
          <IconSearch width={18} height={18} />
          <input
            placeholder="Search content or author…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </div>

      {loading ? <Spinner /> : posts.length === 0 ? (
        <EmptyState title="No posts here">Nothing matches this filter.</EmptyState>
      ) : (
        <div className="report-list">
          {posts.map((p) => (
            <article className="report-card" key={p.id}>
              <div className="report-top">
                <span className={`badge ${p.status === 'visible' ? 'badge-muted' : 'badge-danger'}`}>{p.status}</span>
                <strong>{p.author}</strong>
                <span className="muted small">· {p.category} · {timeAgo(p.createdAt)}{p.groupName ? ` · ${p.groupName}` : ''}</span>
              </div>
              <p>{p.content}</p>
              <div className="report-actions">
                {p.status !== 'visible' &&
                  <button className="btn btn-outline btn-sm" onClick={() => setPost(p, 'visible')}><IconCheck width={14} height={14} /> Restore</button>}
                {p.status !== 'hidden' &&
                  <button className="btn btn-ghost btn-sm" onClick={() => setPost(p, 'hidden')}>Hide</button>}
                {p.status !== 'removed' &&
                  <button className="btn btn-danger btn-sm" onClick={() => setPost(p, 'removed')}>Remove</button>}
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  )
}

/* ------------------------------------------------------------------ */
/*  Announcements                                                      */
/* ------------------------------------------------------------------ */

function AnnounceTab({ onChange }) {
  const { error, success } = useToast()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const send = async () => {
    if (!message.trim()) return error('Write an announcement first.')
    setBusy(true)
    try {
      const res = await api.adminAnnounce({ message })
      success(`Announcement posted and sent to ${res.notified} member${res.notified === 1 ? '' : 's'}.`)
      setMessage('')
      onChange?.()
    } catch (err) { error(err.message) } finally { setBusy(false) }
  }

  return (
    <>
      <p className="muted small">
        This posts to the main feed as an official update and notifies every active member.
      </p>
      <div className="card">
        <label className="field">
          <span>Announcement</span>
          <textarea
            rows={6}
            maxLength={2000}
            placeholder="Write a short update for the whole community…"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </label>
        <div className="filter-row" style={{ justifyContent: 'space-between', marginTop: 12 }}>
          <span className="muted small">{message.length}/2000</span>
          <button className="btn btn-primary" disabled={busy || !message.trim()} onClick={send}>
            <IconBell width={16} height={16} /> Post &amp; notify everyone
          </button>
        </div>
      </div>
    </>
  )
}

import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth'
import { Modal, RowsSkeleton, EmptyState, Chip, formatDate, formatTime, useToast } from '../ui'
import { COUNTIES } from '../constants'
import { IconCalendar, IconPlus, IconPin, IconUser, IconShield, IconRepeat } from '../Icons'

export default function Events() {
  const { user } = useAuth()
  const { error, success } = useToast()
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [county, setCounty] = useState('All')
  const [mine, setMine] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const { events } = await api.listEvents({ county, mine: mine ? 'true' : '' })
      setEvents(events)
    } catch (err) { error(err.message) } finally { setLoading(false) }
  }, [county, mine, error])

  useEffect(() => { load() }, [load])

  const attend = async (ev) => {
    try {
      const { going, attendeeCount } = await api.toggleAttend(ev.id)
      setEvents((l) => l.map((e) => e.id === ev.id ? { ...e, going, attendeeCount } : e))
      success(going ? 'You are going. See you there, brother.' : 'You are no longer attending.')
    } catch (err) { error(err.message) }
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">Meetups &amp; events</h1>
          <p className="muted small">Show up. Belonging is built in person, not just online.</p>
        </div>
        {user && (
          <button className="btn btn-primary btn-sm" onClick={() => setCreateOpen(true)}>
            <IconPlus width={17} height={17} /> Host an event
          </button>
        )}
      </div>

      <div className="filter-row wrap">
        <Chip active={county === 'All'} onClick={() => setCounty('All')}>All counties</Chip>
        <Chip active={county === (user?.county || '')} onClick={() => setCounty(user?.county || 'All')}>{user?.county || 'My county'}</Chip>
        <Chip active={mine} onClick={() => setMine(!mine)}>My events</Chip>
      </div>

      {loading ? <RowsSkeleton /> : events.length === 0 ? (
        <EmptyState
          icon={<IconCalendar width={26} height={26} />}
          title={mine ? 'You have not hosted a meetup yet' : 'No meetups here yet'}
          action={user
            ? <button className="btn btn-outline btn-sm" onClick={() => setCreateOpen(true)}><IconPlus width={16} height={16} /> Host an event</button>
            : null}
        >
          {mine
            ? 'Be the one who starts it — a run, a brunch or a clean-up brings men together.'
            : 'Nothing planned in this area yet. Host a run, a brunch or a clean-up in your county.'}
        </EmptyState>
      ) : (
        <div className="event-list">
          {events.map((ev) => (
            <article className="event-card" key={ev.id}>
              <div className="event-date">
                <strong>{new Date(ev.startsAt).getDate()}</strong>
                <span>{new Date(ev.startsAt).toLocaleDateString('en-KE', { month: 'short' })}</span>
              </div>
              <div className="event-info">
                <Link to={`/events/${ev.id}`} className="event-title">
                  {ev.title}
                  {ev.isRecurring && <span className="recurring-badge" title="Recurring event"><IconRepeat width={12} height={12} /></span>}
                </Link>
                <div className="muted small cluster">
                  <span className="inline-icon"><IconCalendar width={14} height={14} />{formatDate(ev.startsAt)} · {formatTime(ev.startsAt)}</span>
                  {ev.location && <span className="inline-icon"><IconPin width={14} height={14} />{ev.location}{ev.county ? `, ${ev.county}` : ''}</span>}
                  <span className="inline-icon"><IconUser width={14} height={14} />{ev.attendeeCount} going</span>
                  {ev.isRecurring && ev.recurrence && <span className="inline-icon recurring-text"><IconRepeat width={14} height={14} />Weekly on {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][ev.recurrence.day]}</span>}
                </div>
              </div>
              <div className="event-side">
                <span className="badge badge-soft">{ev.cost}</span>
                <button className={`btn btn-sm ${ev.going ? 'btn-ghost' : 'btn-primary'}`} onClick={() => attend(ev)}>
                  {ev.going ? 'Going ✓' : 'Attend'}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <div className="safety-note">
        <IconShield width={18} height={18} />
        <span>Every meetup follows our safety and conduct rules: real organisers, clear location, and an emergency contact. Alcohol is never the centre of MoK events.</span>
      </div>

      <CreateEvent open={createOpen} onClose={() => setCreateOpen(false)} onCreated={() => { setCreateOpen(false); load() }} />
    </div>
  )
}

function CreateEvent({ open, onClose, onCreated }) {
  const { user } = useAuth()
  const { error, success } = useToast()
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({
    title: '', description: '', county: user?.county || '', location: '', startsAt: '', maxAttendees: '', cost: 'Free',
    isRecurring: false, recurrence: null
  })

  const submit = async () => {
    if (!form.title.trim() || !form.startsAt) { error('Add a title and a start date/time.'); return }
    setBusy(true)
    try {
      const payload = {
        ...form,
        maxAttendees: Number(form.maxAttendees) || 0,
        isRecurring: form.isRecurring ? 1 : 0,
        recurrence: form.isRecurring ? { freq: 'weekly', day: 6 } : null // 6 = Saturday
      }
      await api.createEvent(payload)
      success('Event published.')
      onCreated()
    } catch (err) { error(err.message) } finally { setBusy(false) }
  }

  const days = [
    { value: 0, label: 'Sunday' },
    { value: 1, label: 'Monday' },
    { value: 2, label: 'Tuesday' },
    { value: 3, label: 'Wednesday' },
    { value: 4, label: 'Thursday' },
    { value: 5, label: 'Friday' },
    { value: 6, label: 'Saturday' }
  ]

  return (
    <Modal open={open} onClose={onClose} title="Host a meetup" wide
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" onClick={submit} disabled={busy}>{busy ? 'Publishing…' : 'Publish event'}</button></>}>
      <label className="field"><span>Title</span>
        <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Nairobi Business Networking Brunch" /></label>
      <label className="field"><span>Details</span>
        <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
          placeholder="What will happen? Who should come? Any safety notes?" /></label>
      <div className="field-row">
        <label className="field"><span>County</span>
          <select value={form.county} onChange={(e) => setForm({ ...form, county: e.target.value })}>
            <option value="National">National / Online</option>
            {COUNTIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select></label>
        <label className="field"><span>Venue</span>
          <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="e.g. Kilimani Hall" /></label>
      </div>
      <div className="field-row">
        <label className="field"><span>Date &amp; time</span>
          <input type="datetime-local" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} /></label>
        <label className="field"><span>Max attendees <em className="muted">(0 = unlimited)</em></span>
          <input type="number" min="0" value={form.maxAttendees} onChange={(e) => setForm({ ...form, maxAttendees: e.target.value })} /></label>
      </div>
      <label className="field"><span>Cost</span>
        <input value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} placeholder="Free or e.g. KES 500" /></label>
      
      <hr style={{margin: '16px 0', borderColor: 'var(--line)'}} />
      <label className="field checkbox-field">
        <input
          type="checkbox"
          checked={form.isRecurring}
          onChange={(e) => setForm({ ...form, isRecurring: e.target.checked, recurrence: e.target.checked ? { freq: 'weekly', day: 6 } : null })}
        />
        <span style={{fontWeight: 600}}>Make this a recurring event</span>
      </label>
      {form.isRecurring && (
        <div className="field-row" style={{marginTop: 8}}>
          <label className="field"><span>Repeat every week on</span>
            <select
              value={form.recurrence?.day ?? 6}
              onChange={(e) => setForm({ ...form, recurrence: { ...form.recurrence, day: Number(e.target.value) } })}
            >
              {days.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
            </select></label>
        </div>
      )}
    </Modal>
  )
}

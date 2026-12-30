import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { api } from '../api'
import { Avatar, Spinner, formatDate, formatTime, useToast } from '../ui'
import ReportDialog from '../components/ReportDialog'
import { IconCalendar, IconPin, IconUser, IconShield, IconFlag, IconTrash } from '../Icons'

export default function EventDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { error, success } = useToast()
  const [event, setEvent] = useState(null)
  const [attendees, setAttendees] = useState([])
  const [loading, setLoading] = useState(true)
  const [report, setReport] = useState(false)

  const load = useCallback(async () => {
    try {
      const { event, attendees } = await api.getEvent(id)
      setEvent(event); setAttendees(attendees)
    } catch (err) { error(err.message) } finally { setLoading(false) }
  }, [id, error])

  useEffect(() => { load() }, [load])

  const attend = async () => {
    try {
      const { going, attendeeCount } = await api.toggleAttend(event.id)
      setEvent((e) => ({ ...e, going, attendeeCount }))
      success(going ? 'You are going. See you there.' : 'You are no longer attending.')
    } catch (err) { error(err.message) }
  }

  const cancel = async () => {
    if (!confirm('Cancel this event?')) return
    try { await api.cancelEvent(event.id); success('Event cancelled.'); navigate('/events') }
    catch (err) { error(err.message) }
  }

  if (loading) return <div className="page"><Spinner /></div>
  if (!event) return <div className="page"><p className="muted">Event not found.</p></div>

  const full = event.maxAttendees > 0 && event.attendeeCount >= event.maxAttendees

  return (
    <div className="page page-narrow">
      <button className="back-link" onClick={() => navigate('/events')}>← All events</button>

      <article className="event-hero">
        <span className="cat-pill">{event.cost}</span>
        <h1>{event.title}</h1>
        <div className="event-hero-meta">
          <span className="inline-icon"><IconCalendar width={16} height={16} />{formatDate(event.startsAt)} · {formatTime(event.startsAt)}</span>
          <span className="inline-icon"><IconPin width={16} height={16} />{event.location || 'Venue TBC'}{event.county ? `, ${event.county}` : ''}</span>
          <span className="inline-icon"><IconUser width={16} height={16} />{event.attendeeCount} going{event.maxAttendees > 0 ? ` of ${event.maxAttendees}` : ''}</span>
        </div>
        <p className="event-desc">{event.description || 'No extra details provided yet.'}</p>

        <div className="event-hero-actions">
          <button className={`btn ${event.going ? 'btn-ghost' : 'btn-primary'} btn-lg`} onClick={attend} disabled={!event.going && full}>
            {event.going ? 'Going ✓ (tap to leave)' : full ? 'Event full' : 'Attend this event'}
          </button>
          <button className="btn btn-outline" onClick={() => setReport(true)}><IconFlag width={17} height={17} /> Report</button>
          {event.isMine && <button className="btn btn-ghost" onClick={cancel}><IconTrash width={17} height={17} /> Cancel event</button>}
        </div>

        <div className="organiser">
          <Avatar name={event.organiser?.fullName} color={event.organiser?.avatarColor} size={38} photo={event.organiser?.avatarUrl} />
          <div>
            <small className="muted">Organised by</small>
            <div>{event.organiser?.fullName || 'MoK member'}{event.organiser?.county ? ` · ${event.organiser.county}` : ''}</div>
          </div>
        </div>
      </article>

      <section className="safety-card inline">
        <h3><IconShield width={18} height={18} /> Safety &amp; conduct</h3>
        <ul>
          <li>Meet in public, well-lit places and share your plan with someone you trust.</li>
          <li>Respect every attendee. Harassment means removal from MoK.</li>
          <li>Alcohol is not the centre of MoK events — come for the brotherhood.</li>
          <li>An organiser contact is available on request for emergencies.</li>
        </ul>
      </section>

      <section className="attendees">
        <h3>Who is going ({attendees.length})</h3>
        <div className="attendee-row">
          {attendees.map((a, i) => (
            <Link key={i} to={`/feed?authorId=${a.id}`} className="attendee" title={a.fullName}>
              <Avatar name={a.fullName} color={a.avatarColor} size={40} photo={a.avatarUrl} />
              <span>{a.fullName.split(' ')[0]}</span>
            </Link>
          ))}
          {attendees.length === 0 && <p className="muted small">Be the first to say you are going.</p>}
        </div>
      </section>

      <ReportDialog open={report} onClose={() => setReport(false)} targetType="event" targetId={event.id} label={event.title} />
    </div>
  )
}

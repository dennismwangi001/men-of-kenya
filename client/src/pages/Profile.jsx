import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'
import { api } from '../api'
import { Avatar, Chip, timeAgo, useToast } from '../ui'
import { COUNTIES, INTERESTS, AGE_GROUPS, AGE_LABELS } from '../constants'
import { IconLogout, IconCalendar, IconCircles, IconShield, IconCamera } from '../Icons'

export default function Profile() {
  const { user, updateProfile, logout, isStaff } = useAuth()
  const { success, error } = useToast()
  const navigate = useNavigate()
  const fileRef = useRef(null)

  const [tab, setTab] = useState('about')
  const [form, setForm] = useState({ fullName: '', county: '', interests: [], bio: '' })
  const [avatarPreview, setAvatarPreview] = useState(user?.avatarUrl || '')
  const [busy, setBusy] = useState(false)
  const [myPosts, setMyPosts] = useState([])
  const [myEvents, setMyEvents] = useState([])

  useEffect(() => {
    if (user) setForm({ fullName: user.fullName, county: user.county, interests: user.interests || [], bio: user.bio || '' })
  }, [user])

  useEffect(() => {
    setAvatarPreview(user?.avatarUrl || '')
  }, [user])

  useEffect(() => {
    if (!user) return
    api.listPosts({ authorId: user.id }).then(({ posts }) => setMyPosts(posts)).catch(() => {})
    api.listEvents({ mine: 'true' }).then(({ events }) => setMyEvents(events)).catch(() => {})
  }, [user])

  const toggleInterest = (i) =>
    setForm((f) => ({ ...f, interests: f.interests.includes(i) ? f.interests.filter((x) => x !== i) : [...f.interests, i] }))

  const onPhotoPick = (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    if (!f.type.startsWith('image/')) { error('Choose an image (jpg/png).'); return }
    if (f.size > 2_000_000) { error('Image too large (max 2MB).'); return }
    const reader = new FileReader()
    reader.onload = () => setAvatarPreview(String(reader.result))
    reader.readAsDataURL(f)
  }

  const save = async (e) => {
    e.preventDefault()
    setBusy(true)
    try { await updateProfile({ ...form, avatarUrl: avatarPreview }); success('Profile updated.') }
    catch (err) { error(err.message) } finally { setBusy(false) }
  }

  if (!user) return null

  return (
    <div className="page">
      <header className="profile-head">
        <div className="profile-avatar-wrap">
          <Avatar name={user.fullName} color={user.avatarColor} size={72} photo={avatarPreview} />
          <label className="avatar-upload-btn" title="Change photo" aria-label="Change profile photo">
            <input ref={fileRef} type="file" accept="image/*" onChange={onPhotoPick} hidden />
            <IconCamera width={16} height={16} />
          </label>
        </div>
        <div className="profile-id">
          <h1>{user.fullName}</h1>
          <div className="muted small cluster">
            <span>{user.county || 'Kenya'}</span>
            <span className="badge badge-soft">{AGE_LABELS[user.ageGroup] || 'Member'}</span>
            {user.isFounding && <span className="badge badge-founding">Founding Brother</span>}
            {isStaff && <span className="badge">{user.role}</span>}
            {user.isDemo && <span className="badge badge-demo">demo account</span>}
          </div>
          <p className="profile-bio">{user.bio || 'No intro yet — tell the brotherhood what you are about.'}</p>
        </div>
        <button className="btn btn-outline btn-sm" onClick={() => { logout(); navigate('/') }}>
          <IconLogout width={16} height={16} /> Sign out
        </button>
      </header>

      <div className="tabs">
        {['about', 'posts', 'events'].map((t) => (
          <button key={t} className={`tab ${tab === t ? 'tab-on' : ''}`} onClick={() => setTab(t)}>
            {t === 'about' ? 'About & settings' : t === 'posts' ? `My posts (${myPosts.length})` : `My events (${myEvents.length})`}
          </button>
        ))}
      </div>

      {tab === 'about' && (
        <form className="form card" onSubmit={save}>
          <label className="field"><span>Full name</span>
            <input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></label>
          <label className="field"><span>County</span>
            <select value={form.county} onChange={(e) => setForm({ ...form, county: e.target.value })}>
              <option value="">Select county</option>
              {COUNTIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select></label>
          <div className="field"><span>Interests</span>
            <div className="chip-grid">
              {INTERESTS.map((i) => (
                <Chip key={i} type="button" active={form.interests.includes(i)} onClick={() => toggleInterest(i)}>{i}</Chip>
              ))}
            </div>
          </div>
          <label className="field"><span>Intro</span>
            <textarea rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} /></label>
          <p className="muted small">Your age space: <strong>{AGE_GROUPS.find((a) => a.value === user.ageGroup)?.label}</strong>. Contact us to change it.</p>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
        </form>
      )}

      {tab === 'posts' && (
        <div className="feed">
          {myPosts.length === 0 && <p className="muted">You have not posted yet. <Link to="/feed">Share something →</Link></p>}
          {myPosts.map((p) => (
            <Link to={`/post/${p.id}`} key={p.id} className="mini-post">
              <span className="badge badge-muted">{p.isAnonymous ? 'anonymous' : p.category}</span>
              <p>{p.content.slice(0, 160)}</p>
              <small className="muted">{timeAgo(p.createdAt)} · {p.likeCount} reactions · {p.commentCount} replies</small>
            </Link>
          ))}
        </div>
      )}

      {tab === 'events' && (
        <div className="event-list">
          {myEvents.length === 0 && <p className="muted">You have not hosted any events. <Link to="/events">Host one →</Link></p>}
          {myEvents.map((e) => (
            <Link to={`/events/${e.id}`} key={e.id} className="event-card">
              <div className="event-info">
                <span className="event-title">{e.title}</span>
                <div className="muted small">{e.county} · {e.attendeeCount} going</div>
              </div>
            </Link>
          ))}
        </div>
      )}

      <section className="quick-links">
        <Link className="quick" to="/circles"><IconCircles width={20} height={20} /><span>My circles</span></Link>
        <Link className="quick" to="/events"><IconCalendar width={20} height={20} /><span>Meetups</span></Link>
        <Link className="quick" to="/guidelines"><IconShield width={20} height={20} /><span>Community rules</span></Link>
      </section>
    </div>
  )
}

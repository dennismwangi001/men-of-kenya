import { NavLink, Outlet, useNavigate, useLocation, Link } from 'react-router-dom'
import { useState, useEffect } from 'react'
import { useAuth } from '../auth'
import { api } from '../api'
import { Avatar } from '../ui'
import { IconHome, IconUsers, IconCircles, IconCalendar, IconShield, IconUser,
  IconSearch, IconLogout, IconMenu, IconClose, IconBriefcase, IconBell, IconChat,
  IconFire, IconSoccer, IconArrowRight } from '../Icons'

const NAV = [
  { to: '/feed', label: 'Home', Icon: IconHome },
  { to: '/brothers', label: 'Brothers', Icon: IconUsers },
  { to: '/circles', label: 'Circles', Icon: IconCircles },
  { to: '/chat', label: 'Chat', Icon: IconChat },
  { to: '/football', label: 'Football', short: 'Footy', Icon: IconSoccer },
  { to: '/opportunities', label: 'Opportunities', short: 'Opps', Icon: IconBriefcase },
  { to: '/events', label: 'Meetups', Icon: IconCalendar },
  { to: '/support', label: 'Support', Icon: IconShield },
  { to: '/profile', label: 'Profile', Icon: IconUser }
]

function NotifList({ onClose }) {
  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const data = await api.notifications()
        if (active) setNotifications(data.notifications || [])
      } catch (e) {
        console.error(e)
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [])

  const handleClick = async (n) => {
    if (!n.read) {
      try {
        await api.markNotificationsRead()
      } catch {}
    }
    onClose?.()
    if (n.targetType === 'post') {
      // Could navigate to post
    } else if (n.targetType === 'event') {
      // Could navigate to event
    }
  }

  if (loading) return <p className="muted">Loading…</p>
  if (!notifications.length) return <p className="muted">No notifications yet</p>

  return (
    <ul>
      {notifications.slice(0, 20).map(n => (
        <li key={n.id} className={n.read ? '' : 'unread'} onClick={() => handleClick(n)}>
          <span className="notif-text">{n.text}</span>
          <span className="notif-time">{new Date(n.createdAt).toLocaleString('en-KE', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })}</span>
          <IconArrowRight width={16} height={16} />
        </li>
      ))}
    </ul>
  )
}

function Logo() {
  return (
    <Link to="/feed" className="brand" aria-label="Men of Kenya home">
      <span className="brand-mark">M</span>
      <span className="brand-text">
        <strong>Men of Kenya</strong>
        <small>MoK</small>
      </span>
    </Link>
  )
}

export default function Layout() {
  const { user, logout, isStaff } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [q, setQ] = useState('')
  const [unread, setUnread] = useState(0)
  const [notifOpen, setNotifOpen] = useState(false)
  const [streak, setStreak] = useState(null)

  useEffect(() => {
    if (!user) return
    const tick = async () => {
      try { const { unread } = await api.unreadCount(); setUnread(unread) } catch {}
    }
    tick()
    const iv = setInterval(tick, 15000)
    return () => clearInterval(iv)
  }, [user])

  // Load streak on mount and when user changes
  useEffect(() => {
    if (!user) return
    const loadStreak = async () => {
      try {
        const data = await api.getStreak()
        setStreak(data)
      } catch {}
    }
    loadStreak()
  }, [user])

  const doCheckIn = async () => {
    try {
      const data = await api.checkIn()
      setStreak(data)
    } catch (e) {
      console.error(e)
    }
  }

  const doSearch = (e) => {
    e.preventDefault()
    if (q.trim()) navigate(`/feed?q=${encodeURIComponent(q.trim())}`)
  }

  const handleLogout = () => { logout(); navigate('/') }

  return (
    <div className="shell">
      <header className="topbar">
        <div className="topbar-inner">
          <button className="icon-btn only-mobile" onClick={() => setMenuOpen(true)} aria-label="Open menu">
            <IconMenu />
          </button>
          <Logo />
          <form className="search" onSubmit={doSearch} role="search">
            <IconSearch width={18} height={18} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search posts, circles, brothers…" aria-label="Search" />
          </form>
          <div className="topbar-actions">
            {streak && streak.current_streak > 0 && (
              <div className="streak-badge" title={`${streak.current_streak} day streak ${streak.longest_streak > streak.current_streak ? `(${streak.longest_streak} best)` : ''}`}>
                <IconFire width={16} height={16} />
                <span>{streak.current_streak}</span>
              </div>
            )}
            <button className="icon-btn" onClick={() => setNotifOpen(!notifOpen)} title="Notifications" aria-label="Notifications">
              <IconBell width={19} height={19} />
              {unread > 0 && <span className="notif-badge">{unread > 99 ? '99+' : unread}</span>}
            </button>
            <Link to="/profile" className="topbar-user">
              <Avatar name={user?.fullName} color={user?.avatarColor} size={34} photo={user?.avatarUrl} />
            </Link>
          </div>
        </div>
      </header>

      {notifOpen && (
        <div className="notif-dropdown" onClick={() => setNotifOpen(false)}>
          <div className="notif-panel" onClick={(e) => e.stopPropagation()}>
            <div className="notif-head">
              <h4>Notifications</h4>
              <button className="link-btn small" onClick={async () => { await api.markNotificationsRead(); setUnread(0); }}>Mark all read</button>
            </div>
            <div className="notif-list">
              <NotifList onClose={() => setNotifOpen(false)} />
            </div>
          </div>
        </div>
      )}

      <div className="shell-body">
        <aside className="sidebar">
          <nav className="side-nav">
            {NAV.map(({ to, label, Icon }) => (
              <NavLink key={to} to={to} className={({ isActive }) => `side-link ${isActive ? 'active' : ''}`}>
                <Icon width={20} height={20} /><span>{label}</span>
              </NavLink>
            ))}
            {isStaff && (
              <NavLink to="/admin" className={({ isActive }) => `side-link ${isActive ? 'active' : ''}`}>
                <IconShield width={20} height={20} /><span>Moderation</span>
              </NavLink>
            )}
          </nav>

          <div className="side-user">
            <Avatar name={user?.fullName} color={user?.avatarColor} size={40} photo={user?.avatarUrl} />
            <div className="side-user-info">
              <strong>{user?.fullName}</strong>
              <small>{user?.county || 'Kenya'}</small>
              {streak && (
                <div className="side-streak">
                  <IconFire width={12} height={12} />
                  <span>{streak.current_streak} day streak</span>
                  {streak.longest_streak > streak.current_streak && (
                    <span className="muted"> • best: {streak.longest_streak}</span>
                  )}
                </div>
              )}
            </div>
            <div className="side-user-actions">
              {streak && streak.can_check_in && (
                <button className="link-btn small streak-checkin" onClick={doCheckIn}>
                  Check in
                </button>
              )}
              <button className="icon-btn" onClick={handleLogout} title="Sign out" aria-label="Sign out">
                <IconLogout width={18} height={18} />
              </button>
            </div>
          </div>
        </aside>

        <main className="content">
          <div className="route-fade" key={location.pathname}>
            <Outlet />
          </div>
        </main>
      </div>

      <nav className="bottom-nav">
        {NAV.map(({ to, label, short, Icon }) => (
          <NavLink key={to} to={to} className={({ isActive }) => `bottom-link ${isActive ? 'active' : ''}`}>
            <Icon width={22} height={22} /><span>{short || label}</span>
          </NavLink>
        ))}
        {isStaff && (
          <NavLink to="/admin" className={({ isActive }) => `bottom-link ${isActive ? 'active' : ''}`}>
            <IconShield width={22} height={22} /><span>Mod</span>
          </NavLink>
        )}
      </nav>

      {menuOpen && (
        <div className="drawer-backdrop" onClick={() => setMenuOpen(false)}>
          <div className="drawer" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head">
              <Logo />
              <button className="icon-btn" onClick={() => setMenuOpen(false)} aria-label="Close menu">
                <IconClose width={20} height={20} />
              </button>
            </div>
            {NAV.map(({ to, label, Icon }) => (
              <NavLink key={to} to={to} className="drawer-link" onClick={() => setMenuOpen(false)}>
                <Icon width={20} height={20} /><span>{label}</span>
              </NavLink>
            ))}
            {isStaff && (
              <NavLink to="/admin" className="drawer-link" onClick={() => setMenuOpen(false)}>
                <IconShield width={20} height={20} /><span>Moderation</span>
              </NavLink>
            )}
            <button className="drawer-link" onClick={handleLogout}>
              <IconLogout width={20} height={20} /><span>Sign out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

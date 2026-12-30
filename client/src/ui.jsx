import { createContext, useContext, useState, useCallback, useEffect, useMemo } from 'react'
import { IconClose } from './Icons'

/* ---------------- Toasts ---------------- */
const ToastContext = createContext(null)

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const push = useCallback((message, type = 'info') => {
    const id = Math.random().toString(36).slice(2)
    setToasts((t) => [...t, { id, message, type }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200)
  }, [])
  const success = useCallback((m) => push(m, 'success'), [push])
  const error = useCallback((m) => push(m, 'error'), [push])
  const value = useMemo(() => ({ toast: push, success, error }), [push, success, error])
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.type}`}>{t.message}</div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used within ToastProvider')
  return ctx
}

/* ---------------- Avatar ---------------- */
export function Avatar({ name = '?', color = '#0f6b3f', size = 40, anonymous = false, photo = '' }) {
  if (photo && !anonymous) {
    return (
      <img
        className="avatar avatar-photo"
        src={photo}
        alt=""
        style={{ width: size, height: size }}
        aria-hidden="true"
      />
    )
  }
  const initials = anonymous ? '?' : name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase()
  return (
    <span
      className="avatar"
      style={{ width: size, height: size, background: anonymous ? '#6b7280' : color, fontSize: size * 0.4 }}
      aria-hidden="true"
    >
      {initials || '?'}
    </span>
  )
}

/* ---------------- Modal ---------------- */
export function Modal({ open, onClose, title, children, footer, wide = false }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><IconClose width={18} height={18} /></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  )
}

/* ---------------- Small bits ---------------- */
export function Spinner({ label = 'Loading…' }) {
  return (
    <div className="spinner-wrap">
      <span className="spinner" aria-hidden="true" />
      <span className="muted">{label}</span>
    </div>
  )
}

export function EmptyState({ icon, title, children, action }) {
  return (
    <div className="empty">
      {icon && <div className="empty-icon">{icon}</div>}
      <h4>{title}</h4>
      {children && <p className="muted">{children}</p>}
      {action && <div className="empty-action">{action}</div>}
    </div>
  )
}

/* ---------------- Skeletons ---------------- */
export function Skeleton({ className = '' }) {
  return <span className={`skeleton ${className}`} aria-hidden="true" />
}

function SkeletonPost() {
  return (
    <article className="post-card" aria-hidden="true">
      <div className="sk-head">
        <Skeleton className="sk-avatar" />
        <div className="sk-head-lines">
          <Skeleton className="sk-line sk-w40" />
          <Skeleton className="sk-line sk-w25 sk-sm" />
        </div>
      </div>
      <Skeleton className="sk-line sk-w95" />
      <Skeleton className="sk-line sk-w80" />
      <div className="sk-foot">
        <Skeleton className="sk-pill" />
        <Skeleton className="sk-pill" />
      </div>
    </article>
  )
}

export function FeedSkeleton({ count = 3 }) {
  return <div className="feed">{Array.from({ length: count }, (_, i) => <SkeletonPost key={i} />)}</div>
}

export function CardsSkeleton({ count = 6 }) {
  return (
    <div className="circle-grid">
      {Array.from({ length: count }, (_, i) => (
        <div className="circle-card" key={i} aria-hidden="true">
          <div className="sk-head">
            <Skeleton className="sk-square" />
            <div className="sk-head-lines">
              <Skeleton className="sk-line sk-w60" />
              <Skeleton className="sk-line sk-w40 sk-sm" />
            </div>
          </div>
          <Skeleton className="sk-line sk-w95" />
          <Skeleton className="sk-line sk-w70" style={{ marginTop: 10 }} />
          <div className="sk-foot">
            <Skeleton className="sk-pill" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function RowsSkeleton({ count = 4 }) {
  return (
    <div className="event-list">
      {Array.from({ length: count }, (_, i) => (
        <div className="event-card" key={i} aria-hidden="true">
          <Skeleton className="sk-square" />
          <div className="sk-head-lines">
            <Skeleton className="sk-line sk-w50" />
            <Skeleton className="sk-line sk-w70 sk-sm" />
          </div>
        </div>
      ))}
    </div>
  )
}

/* ---------------- Reactions ---------------- */
// Local optimistic update used before the server responds.
export function applyReaction(post, key) {
  const reactions = { ...(post.reactions || {}) }
  let myReaction = post.myReaction || null

  if (myReaction === key) {
    reactions[key] = Math.max(0, (reactions[key] || 1) - 1)
    myReaction = null
  } else {
    if (myReaction) reactions[myReaction] = Math.max(0, (reactions[myReaction] || 1) - 1)
    reactions[key] = (reactions[key] || 0) + 1
    myReaction = key
  }
  const likeCount = Object.values(reactions).reduce((a, b) => a + b, 0)
  return { ...post, reactions, myReaction, likeCount }
}

export function Chip({ active, children, ...props }) {
  return (
    <button type="button" className={`chip ${active ? 'chip-active' : ''}`} {...props}>{children}</button>
  )
}

export function timeAgo(iso) {
  const then = new Date(iso.replace(' ', 'T') + (iso.includes('Z') ? '' : 'Z')).getTime()
  const diff = Math.max(0, Date.now() - then)
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  if (days < 7) return `${days}d ago`
  return new Date(then).toLocaleDateString('en-KE', { day: 'numeric', month: 'short' })
}

export function formatDate(iso) {
  const d = new Date(iso)
  return d.toLocaleDateString('en-KE', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
}
export function formatTime(iso) {
  const d = new Date(iso)
  return d.toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit' })
}

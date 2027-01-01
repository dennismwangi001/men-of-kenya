import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../api'
import { useAuth } from '../auth'
import { Avatar, EmptyState, Spinner, timeAgo, useToast } from '../ui'
import { IconChat, IconTrash } from '../Icons'
import { COUNTIES, SUB_REGIONS } from '../constants'

const GENERAL = 'general'
const POLL_MS = 4000
const MAX_LEN = 1000

// Optimistic messages carry a `pending-` id until the server confirms them.
const isPending = (m) => String(m.id).startsWith('pending')

export default function Chat() {
  const { user, isStaff } = useAuth()
  const { error } = useToast()

  const [room, setRoom] = useState(GENERAL)
  const [label, setLabel] = useState('General community chat')
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(true)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)

  const streamRef = useRef(null)
  const lastIdRef = useRef(0)

  const county = user?.county || ''
  const area = user?.subRegion || ''

  const quickRooms = useMemo(() => {
    const rooms = [{ key: GENERAL, label: 'General' }]
    if (county) rooms.push({ key: `county:${county}`, label: county })
    if (county && area) rooms.push({ key: `area:${county}|${area}`, label: area })
    return rooms
  }, [county, area])

  // Load a room whenever the selection changes.
  useEffect(() => {
    let active = true
    setLoading(true)
    setMessages([])
    lastIdRef.current = 0

    api.chatMessages(room)
      .then((r) => {
        if (!active) return
        setMessages(r.messages)
        setLabel(r.label)
      })
      .catch((err) => { if (active) error(err.message) })
      .finally(() => { if (active) setLoading(false) })

    return () => { active = false }
  }, [room, error])

  useEffect(() => {
    lastIdRef.current = messages.length ? messages[messages.length - 1].id : 0
  }, [messages])

  // Poll for new messages while the tab is visible.
  useEffect(() => {
    const iv = setInterval(async () => {
      if (document.hidden) return
      try {
        const r = await api.chatMessages(room, lastIdRef.current)
        if (!r.messages.length) return
        setMessages((list) => {
          const seen = new Set(list.map((m) => m.id))
          return [...list, ...r.messages.filter((m) => !seen.has(m.id))]
        })
      } catch { /* a dropped poll is fine, the next one catches up */ }
    }, POLL_MS)
    return () => clearInterval(iv)
  }, [room])

  // Keep the newest message in view.
  useEffect(() => {
    const el = streamRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages])

  const send = async (e) => {
    e.preventDefault()
    const body = text.trim()
    if (!body || sending) return

    setSending(true)
    setText('')

    const temp = {
      id: `pending-${Date.now()}`,
      content: body,
      createdAt: new Date().toISOString(),
      isMine: true,
      author: {
        fullName: user.fullName,
        avatarColor: user.avatarColor,
        avatarUrl: user.avatarUrl,
        county: user.county,
        isFounding: user.isFounding
      }
    }
    setMessages((list) => [...list, temp])

    try {
      const { message } = await api.chatSend(room, body)
      setMessages((list) => list.map((m) => (m.id === temp.id ? message : m)))
      lastIdRef.current = message.id
    } catch (err) {
      error(err.message)
      setMessages((list) => list.filter((m) => m.id !== temp.id))
      setText(body)
    } finally {
      setSending(false)
    }
  }

  const remove = async (m) => {
    if (!window.confirm('Remove this message from the chat?')) return
    try {
      await api.chatRemove(m.id)
      setMessages((list) => list.filter((x) => x.id !== m.id))
    } catch (err) { error(err.message) }
  }

  return (
    <div className="page chat-page">
      <div className="page-head">
        <div>
          <h1 className="page-title"><IconChat width={22} height={22} /> Chat</h1>
          <p className="muted small">
            Talk with brothers in real time. Be kind — everyone in a room can read it.
          </p>
        </div>
      </div>

      <div className="chat-picker">
        <div className="chip-row">
          {quickRooms.map((r) => (
            <button
              key={r.key}
              type="button"
              className={`chip ${room === r.key ? 'chip-active' : ''}`}
              onClick={() => setRoom(r.key)}
            >
              {r.label}
            </button>
          ))}
        </div>

        <select value={room} onChange={(e) => setRoom(e.target.value)} aria-label="Choose a chat room">
          <option value={GENERAL}>General community chat</option>
          <optgroup label="Counties">
            {COUNTIES.map((c) => <option key={c} value={`county:${c}`}>{c} County chat</option>)}
          </optgroup>
          {Object.entries(SUB_REGIONS).map(([c, subs]) => (
            <optgroup key={c} label={`${c} — areas`}>
              {subs.map((s) => <option key={s} value={`area:${c}|${s}`}>{s} ({c})</option>)}
            </optgroup>
          ))}
        </select>
      </div>

      <section className="chat-main">
        <header className="chat-head">
          <strong>{label}</strong>
          <span className="muted small">{messages.length} messages</span>
        </header>

        <div className="chat-stream" ref={streamRef}>
          {loading ? (
            <Spinner label="Opening the room…" />
          ) : messages.length === 0 ? (
            <EmptyState title="No messages yet">
              Be the first to say something — a simple “Karibu” goes a long way.
            </EmptyState>
          ) : (
            messages.map((m) => (
              <div className={`msg ${m.isMine ? 'msg-mine' : ''}`} key={m.id}>
                {!m.isMine && (
                  <Avatar
                    name={m.author?.fullName || '?'}
                    color={m.author?.avatarColor}
                    photo={m.author?.avatarUrl}
                    size={34}
                  />
                )}
                <div className="msg-body">
                  {!m.isMine && (
                    <span className="msg-who">
                      {m.author?.fullName}
                      {m.author?.isFounding && <em className="muted"> · founding member</em>}
                    </span>
                  )}
                  <p className="msg-text">{m.content}</p>
                  <span className="msg-meta">
                    {isPending(m) ? 'sending…' : timeAgo(m.createdAt)}
                    {isStaff && !isPending(m) && (
                      <button className="link-btn tiny" onClick={() => remove(m)} title="Remove message">
                        <IconTrash width={12} height={12} />
                      </button>
                    )}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        <form className="chat-composer" onSubmit={send}>
          <input
            value={text}
            maxLength={MAX_LEN}
            onChange={(e) => setText(e.target.value)}
            placeholder={`Message ${label}…`}
            aria-label="Write a message"
          />
          <button className="btn btn-primary" type="submit" disabled={sending || !text.trim()}>
            Send
          </button>
        </form>
      </section>
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import { api } from '../api'
import { useAuth } from '../auth'
import { Avatar, useToast } from '../ui'
import { CATEGORIES } from '../constants'
import { IconSparkle, IconLock, IconMic, IconPlay, IconStop } from '../Icons'

export default function Composer({ groups = [], defaultGroupId = '', onCreated, seed }) {
  const { user } = useAuth()
  const { error, success } = useToast()
  const [content, setContent] = useState('')
  const [category, setCategory] = useState('General')
  const [groupId, setGroupId] = useState(defaultGroupId ? String(defaultGroupId) : '')
  const [anonymous, setAnonymous] = useState(false)
  const [busy, setBusy] = useState(false)
  const boxRef = useRef(null)
  const [recording, setRecording] = useState(false)
  const [audioUrl, setAudioUrl] = useState('')
  const [durationSec, setDurationSec] = useState(0)
  const mediaRecorderRef = useRef(null)
  const chunksRef = useRef([])
  const timerRef = useRef(null)

  useEffect(() => {
    if (seed && seed.text) {
      setContent(seed.text)
      boxRef.current?.focus()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed?.nonce])

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mr = new MediaRecorder(stream)
      chunksRef.current = []
      mr.ondataavailable = () => chunksRef.current.push(mr.event.data)
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' })
        const reader = new FileReader()
        reader.onload = () => setAudioUrl(String(reader.result))
        reader.readAsDataURL(blob)
        stream.getTracks().forEach((t) => t.stop())
      }
      mr.start()
      setRecording(true)
      setDurationSec(0)
      timerRef.current = setInterval(() => setDurationSec((d) => d + 1), 1000)
    } catch {
      error('Microphone access denied.')
    }
  }

  const stopRecording = () => {
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop()
      clearInterval(timerRef.current)
      setRecording(false)
    }
  }

  const submit = async (e) => {
    e.preventDefault()
    if (!content.trim() && !audioUrl) return
    setBusy(true)
    try {
      const { post } = await api.createPost({
        content,
        category,
        groupId: groupId ? Number(groupId) : null,
        isAnonymous: anonymous,
        audioUrl,
        durationSec
      })
      setContent('')
      setAnonymous(false)
      setAudioUrl('')
      setDurationSec(0)
      success('Posted. Thank you for sharing.')
      onCreated?.(post)
    } catch (err) {
      error(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="composer" onSubmit={submit}>
      <div className="composer-top">
        <Avatar name={user?.fullName} color={user?.avatarColor} size={42} anonymous={anonymous} photo={user?.avatarUrl} />
        <textarea
          ref={boxRef}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={content.length > 90 ? 5 : 2}
          placeholder={anonymous ? 'Share what is really on your mind — anonymously…' : 'What is on your mind, brother?'}
          maxLength={5000}
        />
      </div>

      {audioUrl && (
        <div className="audio-preview">
          <audio controls src={audioUrl} />
          <span className="muted small">{durationSec}s</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setAudioUrl(''); setDurationSec(0); }}>Clear</button>
        </div>
      )}

      {anonymous && (
        <div className="anon-note">
          <IconLock width={16} height={16} />
          <span>You are posting as <strong>Anonymous Brother</strong>. Your name and photo stay hidden from everyone — including moderators. Speak freely.</span>
        </div>
      )}

      <div className="composer-controls">
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>

        <select value={groupId} onChange={(e) => setGroupId(e.target.value)} aria-label="Circle">
          <option value="">Community feed (everyone)</option>
          {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>

        <label className={`anon-toggle ${anonymous ? 'on' : ''}`}>
          <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />
          <IconSparkle width={15} height={15} />
          <span>Post anonymously</span>
        </label>

        <button type="button" className={`btn btn-sm ${recording ? 'btn-danger' : 'btn-outline'}`} onClick={recording ? stopRecording : startRecording}>
          {recording ? <><IconStop width={16} height={16} /> Stop recording</> : <><IconMic width={16} height={16} /> Voice note</>}
        </button>

        <button className="btn btn-primary" disabled={busy || (!content.trim() && !audioUrl)}>
          {busy ? 'Posting…' : 'Post'}
        </button>
      </div>
    </form>
  )
}

import { useEffect, useRef, useState } from 'react'
import { api } from '../api'
import { useAuth } from '../auth'
import { Avatar, useToast } from '../ui'
import { CATEGORIES } from '../constants'
import { IconSparkle, IconLock, IconMic, IconPlay, IconStop, IconCamera } from '../Icons'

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
  const [imageUrl, setImageUrl] = useState('')
  const mediaRecorderRef = useRef(null)
  const chunksRef = useRef([])
  const timerRef = useRef(null)
  const fileInputRef = useRef(null)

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

  const handleImageSelect = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    
    // Check file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      error('Image too large. Please choose an image under 5MB.')
      return
    }
    
    // Check file type
    if (!file.type.startsWith('image/')) {
      error('Please select an image file.')
      return
    }
    
    const reader = new FileReader()
    reader.onload = () => setImageUrl(String(reader.result))
    reader.readAsDataURL(file)
  }

  const submit = async (e) => {
    e.preventDefault()
    if (!content.trim() && !audioUrl && !imageUrl) return
    setBusy(true)
    try {
      const { post } = await api.createPost({
        content,
        category,
        groupId: groupId ? Number(groupId) : null,
        isAnonymous: anonymous,
        audioUrl,
        durationSec,
        imageUrl
      })
      setContent('')
      setAnonymous(false)
      setAudioUrl('')
      setDurationSec(0)
      setImageUrl('')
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

      {imageUrl && (
        <div className="image-preview">
          <img src={imageUrl} alt="Upload preview" />
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setImageUrl('')}>Remove photo</button>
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

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={handleImageSelect}
        />
        <button type="button" className="btn btn-sm btn-outline" onClick={() => fileInputRef.current?.click()}>
          <IconCamera width={16} height={16} /> Photo
        </button>

        <button className="btn btn-primary" disabled={busy || (!content.trim() && !audioUrl && !imageUrl)}>
          {busy ? 'Posting…' : 'Post'}
        </button>
      </div>
    </form>
  )
}

import { useCallback, useEffect, useState } from 'react'
import { api } from '../api'
import { useAuth } from '../auth'
import { Avatar, Chip, CardsSkeleton, EmptyState, Modal, timeAgo, useToast } from '../ui'
import ReportDialog from '../components/ReportDialog'
import { COUNTIES, OPPORTUNITY_TYPES, OPPORTUNITY_LABELS, MENTORSHIP_TYPES } from '../constants'
import { IconBriefcase, IconPlus, IconSearch, IconCheck, IconLock } from '../Icons'

export default function Opportunities() {
  const { error, success } = useToast()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [type, setType] = useState('All')
  const [county, setCounty] = useState('All')
  const [q, setQ] = useState('')
  const [createOpen, setCreateOpen] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const { opportunities } = await api.listOpportunities({ type, county, q })
      setItems(opportunities)
    } catch (err) { error(err.message) } finally { setLoading(false) }
  }, [type, county, q, error])

  useEffect(() => { load() }, [load])

  const toggleInterest = async (o) => {
    // Optimistic: flip locally, then confirm.
    setItems((list) => list.map((x) => x.id === o.id
      ? { ...x, myInterest: !x.myInterest, interestCount: x.interestCount + (x.myInterest ? -1 : 1) }
      : x))
    try {
      const { interested, interestCount } = await api.toggleOpportunityInterest(o.id)
      setItems((list) => list.map((x) => x.id === o.id ? { ...x, myInterest: interested, interestCount } : x))
      success(interested ? 'Noted. The brother who posted it can see your interest.' : 'Interest removed.')
    } catch (err) {
      error(err.message)
      load()
    }
  }

  const setOpen = async (o, isOpen) => {
    try {
      await api.setOpportunityOpen(o.id, isOpen)
      setItems((list) => list.map((x) => x.id === o.id ? { ...x, isOpen } : x))
      success(isOpen ? 'Reopened.' : 'Marked as filled.')
    } catch (err) { error(err.message) }
  }

  const remove = async (o) => {
    if (!window.confirm('Remove this post for good?')) return
    try {
      await api.deleteOpportunity(o.id)
      setItems((list) => list.filter((x) => x.id !== o.id))
      success('Removed.')
    } catch (err) { error(err.message) }
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">Opportunities &amp; Mentorship</h1>
          <p className="muted small">Jobs, gigs, tenders and partnerships &mdash; and brothers ready to mentor or be mentored.</p>
        </div>
        <button className="btn btn-primary btn-sm" onClick={() => setCreateOpen(true)}>
          <IconPlus width={17} height={17} /> Post an opportunity
        </button>
      </div>

      <div className="filters">
        <div className="search-inline">
          <IconSearch width={18} height={18} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search opportunities…" />
        </div>
        <label className="filter-select">
          <select value={county} onChange={(e) => setCounty(e.target.value)} aria-label="County">
            <option value="All">All counties</option>
            <option value="National">National (remote)</option>
            {COUNTIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
      </div>

      <div className="filter-row wrap">
        <Chip active={type === 'All'} onClick={() => setType('All')}>Everything</Chip>
        {OPPORTUNITY_TYPES.map((t) => (
          <Chip key={t.value} active={type === t.value} onClick={() => setType(t.value)}>{t.label}</Chip>
        ))}
      </div>

      {loading ? <CardsSkeleton /> : items.length === 0 ? (
        <EmptyState
          icon={<IconBriefcase width={26} height={26} />}
          title="Nothing here yet"
          action={<button className="btn btn-outline btn-sm" onClick={() => setCreateOpen(true)}><IconPlus width={16} height={16} /> Post an opportunity</button>}
        >
          Be the first — post a job, a gig, a tender or offer to mentor a younger brother.
        </EmptyState>
      ) : (
        <div className="circle-grid">
          {items.map((o) => (
            <OpportunityCard key={o.id} o={o} onInterest={toggleInterest} onSetOpen={setOpen} onRemove={remove} />
          ))}
        </div>
      )}

      <CreateOpportunity open={createOpen} onClose={() => setCreateOpen(false)} onCreated={(o) => { setCreateOpen(false); setItems((list) => [o, ...list]) }} />
    </div>
  )
}

function OpportunityCard({ o, onInterest, onSetOpen, onRemove }) {
  const [reporting, setReporting] = useState(false)
  const mentorship = MENTORSHIP_TYPES.includes(o.type)

  return (
    <article className={`opp-card ${o.isOpen ? '' : 'opp-closed'}`}>
      <div className="opp-top">
        <span className={`badge ${mentorship ? 'badge-mentor' : 'badge-soft'}`}>{OPPORTUNITY_LABELS[o.type] || o.type}</span>
        {!o.isOpen && <span className="badge badge-muted">filled</span>}
      </div>

      <h3 className="opp-title">{o.title}</h3>
      {o.description && <p className="opp-desc">{o.description}</p>}

      {o.contact && (
        <p className="opp-contact"><IconCheck width={14} height={14} /> How to reach out: <strong>{o.contact}</strong></p>
      )}

      <div className="opp-author">
        <Avatar name={o.author.fullName} color={o.author.avatarColor} size={30} photo={o.author.avatarUrl} />
        <div className="opp-author-id">
          <span>{o.author.fullName}{o.author.isDemo && <span className="badge badge-demo">demo</span>}</span>
          <small className="muted">{(o.county === 'National' ? 'National · remote' : o.county) + ' · ' + timeAgo(o.createdAt)}</small>
        </div>
      </div>

      <div className="opp-foot">
        <span className="muted small">{o.interestCount} {o.interestCount === 1 ? 'brother interested' : 'brothers interested'}</span>
        {o.isMine ? (
          <div className="opp-actions">
            <button className="btn btn-ghost btn-sm" onClick={() => onSetOpen(o, !o.isOpen)}>{o.isOpen ? 'Mark filled' : 'Reopen'}</button>
            <button className="btn btn-ghost btn-sm" onClick={() => onRemove(o)}>Remove</button>
          </div>
        ) : (
          <div className="opp-actions">
            <button className="btn btn-ghost btn-sm" onClick={() => setReporting(true)}>Report</button>
            <button className={`btn btn-sm ${o.myInterest ? 'btn-ghost' : 'btn-primary'}`} onClick={() => onInterest(o)}>
              {o.myInterest ? '\u2713 Interested' : 'I\u2019m interested'}
            </button>
          </div>
        )}
      </div>

      <p className="opp-note">
        <IconLock width={13} height={13} />
        MoK never shares your number automatically — the brother who posted sees how many are interested.
      </p>

      <ReportDialog open={reporting} onClose={() => setReporting(false)} targetType="opportunity" targetId={o.id} label={o.title} />
    </article>
  )
}

function CreateOpportunity({ open, onClose, onCreated }) {
  const { user } = useAuth()
  const { error, success } = useToast()
  const [form, setForm] = useState({ type: 'job', title: '', description: '', county: user?.county || 'National', contact: '' })
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    if (!form.title.trim()) { error('Give your opportunity a title.'); return }
    setBusy(true)
    try {
      const { opportunity } = await api.createOpportunity(form)
      success('Posted. The brotherhood can see it now.')
      setForm({ type: 'job', title: '', description: '', county: user?.county || 'National', contact: '' })
      onCreated(opportunity)
    } catch (err) { error(err.message) } finally { setBusy(false) }
  }

  return (
    <Modal open={open} onClose={onClose} title="Post an opportunity"
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" onClick={submit} disabled={busy}>{busy ? 'Posting…' : 'Post'}</button></>}>
      <label className="field"><span>What are you posting?</span>
        <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
          {OPPORTUNITY_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select></label>
      <label className="field"><span>Title</span>
        <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={140}
          placeholder="e.g. Hiring a driver in Nakuru" /></label>
      <label className="field"><span>Details</span>
        <textarea rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
          placeholder="Describe it plainly — what it is, who it suits, and any requirements." /></label>
      <div className="field-row">
        <label className="field"><span>County</span>
          <select value={form.county} onChange={(e) => setForm({ ...form, county: e.target.value })}>
            <option value="National">National (remote)</option>
            {COUNTIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select></label>
        <label className="field"><span>How to reach you <em className="muted">(optional)</em></span>
          <input value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} maxLength={160}
            placeholder="e.g. Interested men can DM me on WhatsApp" /></label>
      </div>
      <p className="form-note">Only share contact details you are comfortable making visible to members.</p>
    </Modal>
  )
}

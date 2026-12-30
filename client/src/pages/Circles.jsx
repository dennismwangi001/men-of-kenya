import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth'
import { Modal, CardsSkeleton, EmptyState, Chip, useToast } from '../ui'
import { COUNTIES, INTERESTS } from '../constants'
import { IconCircles, IconPlus, IconSearch } from '../Icons'

const AUDIENCE_LABEL = { all: 'Open to all men', young: 'Young men', adult: 'Adult men' }

export default function Circles() {
  const { user } = useAuth()
  const { error, success } = useToast()
  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(true)
  const [interest, setInterest] = useState('All')
  const [q, setQ] = useState('')
  const [createOpen, setCreateOpen] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const { groups } = await api.listGroups({ interest, query: q })
      setGroups(groups)
    } catch (err) { error(err.message) } finally { setLoading(false) }
  }, [interest, q, error])

  useEffect(() => { load() }, [load])

  const toggle = async (g) => {
    try {
      const { joined, memberCount } = await api.toggleGroup(g.id)
      setGroups((list) => list.map((x) => x.id === g.id ? { ...x, isMember: joined, memberCount } : x))
      success(joined ? `You joined ${g.name}.` : `You left ${g.name}.`)
    } catch (err) { error(err.message) }
  }

  const mine = groups.filter((g) => g.isMember)

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">Men&rsquo;s Circles</h1>
          <p className="muted small">Small groups by county, age and interest — where real brotherhood grows.</p>
        </div>
        <button className="btn btn-primary btn-sm" onClick={() => setCreateOpen(true)}>
          <IconPlus width={17} height={17} /> Start a circle
        </button>
      </div>

      <div className="filters">
        <div className="search-inline">
          <IconSearch width={18} height={18} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search circles…" />
        </div>
      </div>

      <div className="filter-row wrap">
        <Chip active={interest === 'All'} onClick={() => setInterest('All')}>All interests</Chip>
        {INTERESTS.map((i) => <Chip key={i} active={interest === i} onClick={() => setInterest(i)}>{i}</Chip>)}
      </div>

      {mine.length > 0 && (
        <section className="mine-section">
          <h3 className="mini-title">Your circles</h3>
          <div className="circle-grid">
            {mine.map((g) => <CircleCard key={g.id} group={g} onToggle={toggle} />)}
          </div>
        </section>
      )}

      <section>
        <h3 className="mini-title">Discover circles</h3>
        {loading ? <CardsSkeleton /> : groups.length === 0 ? (
          <EmptyState
            icon={<IconCircles width={26} height={26} />}
            title="No circles match yet"
            action={<button className="btn btn-outline btn-sm" onClick={() => setCreateOpen(true)}><IconPlus width={16} height={16} /> Start a circle</button>}
          >
            Try a different interest — or start a circle for your county and invite the brothers.
          </EmptyState>
        ) : (
          <div className="circle-grid">
            {groups.map((g) => <CircleCard key={g.id} group={g} onToggle={toggle} />)}
          </div>
        )}
      </section>

      <CreateCircle open={createOpen} onClose={() => setCreateOpen(false)} onCreated={() => { setCreateOpen(false); load() }} />
    </div>
  )
}

function CircleCard({ group, onToggle }) {
  return (
    <article className="circle-card">
      <div className="circle-card-top">
        <span className="circle-avatar">{group.name[0]}</span>
        <div>
          <Link to={`/circles/${group.id}`} className="circle-name">{group.name}</Link>
          <div className="muted small">{group.county} · {group.interest}</div>
        </div>
      </div>
      <p className="circle-desc">{group.description || 'A new circle for the brotherhood.'}</p>
      <div className="circle-foot">
        <span className="muted small">{group.memberCount} {group.memberCount === 1 ? 'member' : 'members'} · {AUDIENCE_LABEL[group.audience]}</span>
        <button className={`btn btn-sm ${group.isMember ? 'btn-ghost' : 'btn-primary'}`} onClick={() => onToggle(group)}>
          {group.isMember ? 'Leave' : 'Join'}
        </button>
      </div>
    </article>
  )
}

function CreateCircle({ open, onClose, onCreated }) {
  const { user } = useAuth()
  const { error, success } = useToast()
  const [form, setForm] = useState({ name: '', description: '', county: user?.county || 'National', interest: 'Business', audience: 'all' })
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    if (!form.name.trim()) { error('Give your circle a name.'); return }
    setBusy(true)
    try {
      await api.createGroup(form)
      success('Circle created.')
      setForm({ name: '', description: '', county: user?.county || 'National', interest: 'Business', audience: 'all' })
      onCreated()
    } catch (err) { error(err.message) } finally { setBusy(false) }
  }

  return (
    <Modal open={open} onClose={onClose} title="Start a Men&rsquo;s Circle"
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" onClick={submit} disabled={busy}>{busy ? 'Creating…' : 'Create circle'}</button></>}>
      <label className="field"><span>Circle name</span>
        <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Nakuru Fathers Circle" /></label>
      <label className="field"><span>What is it about?</span>
        <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
          placeholder="Describe the circle and who should join." /></label>
      <div className="field-row">
        <label className="field"><span>County</span>
          <select value={form.county} onChange={(e) => setForm({ ...form, county: e.target.value })}>
            <option value="National">National (online)</option>
            {COUNTIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select></label>
        <label className="field"><span>Interest</span>
          <select value={form.interest} onChange={(e) => setForm({ ...form, interest: e.target.value })}>
            {INTERESTS.map((i) => <option key={i} value={i}>{i}</option>)}
          </select></label>
      </div>
        <label className="field"><span>Who can join?</span>
          <select value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })}>
            <option value="all">Open to all men</option>
            <option value="young">Young men (18–25)</option>
            <option value="adult">Adult men (26+)</option>
          </select></label>
    </Modal>
  )
}

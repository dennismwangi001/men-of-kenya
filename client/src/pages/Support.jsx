import { useEffect, useState } from 'react'
import { api } from '../api'
import { Spinner, useToast } from '../ui'
import { IconPhone, IconShield, IconHeart } from '../Icons'

export default function Support() {
  const { error } = useToast()
  const [resources, setResources] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.listResources()
      .then(({ resources }) => setResources(resources))
      .catch((e) => error(e.message))
      .finally(() => setLoading(false))
  }, [error])

  const crisis = resources.filter((r) => r.isCrisis)
  const rest = resources.filter((r) => !r.isCrisis)
  const groups = rest.reduce((acc, r) => {
    acc[r.category] = acc[r.category] || []
    acc[r.category].push(r)
    return acc
  }, {})

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">Support &amp; wellness</h1>
          <p className="muted small">You are not weak for needing help. Every strong man asks for it.</p>
        </div>
      </div>

      <section className="crisis-banner">
        <IconPhone width={24} height={24} />
        <div>
          <strong>If you may hurt yourself or someone else, get human help right now.</strong>
          <p>The community can support you, but urgent danger needs immediate human help.</p>
        </div>
      </section>

      <section className="crisis-grid">
        {crisis.map((r) => (
          <div className="crisis-card" key={r.id}>
            <h3><IconShield width={18} height={18} /> {r.title}</h3>
            <p>{r.body}</p>
            {r.contact && <p className="crisis-contact">{r.contact}</p>}
          </div>
        ))}
      </section>

      {loading ? <Spinner /> : (
        Object.entries(groups).map(([cat, items]) => (
          <section key={cat} className="resource-section">
            <h2 className="mini-title">{cat}</h2>
            <div className="resource-grid">
              {items.map((r) => (
                <article className="resource-card" key={r.id}>
                  <span className="resource-icon"><IconHeart width={18} height={18} /></span>
                  <h3>{r.title}</h3>
                  <p>{r.body}</p>
                  {r.contact && <p className="muted small">{r.contact}</p>}
                </article>
              ))}
            </div>
          </section>
        ))
      )}

      <section className="notice">
        MoK is not a substitute for professional medical or mental-health care. These resources point you to
        real help — counsellors, helplines and peers who understand.
      </section>
    </div>
  )
}

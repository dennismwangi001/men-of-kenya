import { useState } from 'react'
import { api } from '../api'
import { Modal, useToast } from '../ui'
import { REPORT_REASONS } from '../constants'

export default function ReportDialog({ open, onClose, targetType, targetId, label }) {
  const { success, error } = useToast()
  const [reason, setReason] = useState('')
  const [details, setDetails] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    if (!reason) { error('Please choose a reason.'); return }
    setBusy(true)
    try {
      const res = await api.report({ targetType, targetId, reason, details })
      success(res.message || 'Report submitted.')
      setReason(''); setDetails(''); onClose()
    } catch (err) {
      error(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Report to moderators"
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-danger" onClick={submit} disabled={busy}>{busy ? 'Sending…' : 'Submit report'}</button>
        </>
      }
    >
      {label && <p className="muted small">Reporting: {label}</p>}
      <label className="field">
        <span>Reason</span>
        <select value={reason} onChange={(e) => setReason(e.target.value)}>
          <option value="">Select a reason</option>
          {REPORT_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </label>
      <label className="field">
        <span>More detail <em className="muted">(optional)</em></span>
        <textarea rows={3} value={details} onChange={(e) => setDetails(e.target.value)}
          placeholder="Anything that helps a moderator understand what happened." />
      </label>
      <p className="form-note">Reports are private. The other member is not told who reported them.</p>
    </Modal>
  )
}

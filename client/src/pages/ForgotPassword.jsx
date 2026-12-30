import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { api } from '../api'

export default function ForgotPassword() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  async function onSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      await api.requestReset(email)
      setSent(true)
    } catch (err) {
      setError(err.error || 'Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  if (sent) {
    return (
      <div className="page-wrap">
        <div className="auth-card">
          <h2>Check your email</h2>
          <p>We sent a password reset link to <strong>{email}</strong>.</p>
          <p>The link expires in 1 hour.</p>
          <p style={{ fontSize: '14px', color: '#666' }}>
            Didn't receive it? Check your spam folder or request another link.
          </p>
          <button
            className="btn btn--primary"
            onClick={() => { setSent(false); setEmail(''); }}
            disabled={loading}
          >
            Request another link
          </button>
          <div style={{ marginTop: '16px' }}>
            <Link to="/login">Back to login</Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="page-wrap">
      <div className="auth-card">
        <h2>Forgot password?</h2>
        <p>Enter your email and we'll send you a link to reset it.</p>

        {error && <div className="alert alert--error">{error}</div>}

        <form onSubmit={onSubmit}>
          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
            />
          </div>

          <button type="submit" className="btn btn--primary" disabled={loading}>
            {loading ? 'Sending...' : 'Send reset link'}
          </button>
        </form>

        <div style={{ marginTop: '16px' }}>
          <Link to="/login">Back to login</Link>
        </div>
      </div>
    </div>
  )
}

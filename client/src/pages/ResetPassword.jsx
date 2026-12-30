import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { api } from '../api'

export default function ResetPassword() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    if (!token) {
      setError('No reset link provided. Request a new one.')
    }
  }, [token])

  async function onSubmit(e) {
    e.preventDefault()
    setError('')

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }

    setLoading(true)

    try {
      await api.resetPassword(token, newPassword)
      setSuccess(true)
    } catch (err) {
      setError(err.error || 'Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  if (success) {
    return (
      <div className="page-wrap">
        <div className="auth-card">
          <h2>Password updated!</h2>
          <p>Your password has been changed successfully.</p>
          <button
            className="btn btn--primary"
            onClick={() => navigate('/login')}
          >
            Sign in
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="page-wrap">
      <div className="auth-card">
        <h2>Reset password</h2>
        <p>Enter your new password below.</p>

        {error && <div className="alert alert--error">{error}</div>}

        <form onSubmit={onSubmit}>
          <div className="form-group">
            <label htmlFor="newPassword">New password</label>
            <input
              id="newPassword"
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 6 characters"
              autoComplete="new-password"
            />
          </div>

          <div className="form-group">
            <label htmlFor="confirmPassword">Confirm password</label>
            <input
              id="confirmPassword"
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repeat your password"
              autoComplete="new-password"
            />
          </div>

          <button type="submit" className="btn btn--primary" disabled={loading || !token}>
            {loading ? 'Updating...' : 'Update password'}
          </button>
        </form>

        <div style={{ marginTop: '16px' }}>
          <Link to="/login">Back to login</Link>
        </div>
      </div>
    </div>
  )
}

import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'
import { useToast } from '../ui'
import { IconLock } from '../Icons'

export default function Login() {
  const { login } = useAuth()
  const { error } = useToast()
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '' })
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      await login(form)
      navigate('/feed')
    } catch (err) {
      error(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <Link to="/" className="auth-brand brand">
          <span className="brand-mark">M</span>
          <span className="brand-text"><strong>Men of Kenya</strong><small>MoK</small></span>
        </Link>
        <h1>Welcome back, brother</h1>
        <p className="muted">Sign in to your community.</p>

        <form onSubmit={submit} className="form">
          <label className="field">
            <span>Email</span>
            <input type="email" required value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" />
          </label>
          <label className="field">
            <span>Password</span>
            <input type="password" required value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Your password" />
          </label>
          <button className="btn btn-primary btn-block" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="auth-alt">
          <Link to="/forgot-password">Forgot password?</Link>
        </p>
        <p className="auth-alt">New here? <Link to="/register">Create an account</Link></p>
        <p className="form-note"><IconLock width={15} height={15} /> Your email is never shown to other members.</p>
      </div>
    </div>
  )
}

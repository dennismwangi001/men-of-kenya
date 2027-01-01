import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'
import { useToast, Chip } from '../ui'
import { api } from '../api'
import { AGE_GROUPS, COUNTIES, INTERESTS, SUB_REGIONS } from '../constants'
import { IconShield } from '../Icons'

const CURRENT_YEAR = new Date().getFullYear()
const MAX_YEAR = CURRENT_YEAR - 18
const YEARS = Array.from({ length: MAX_YEAR - 1940 + 1 }, (_, i) => MAX_YEAR - i)

export default function Register() {
  const { register } = useAuth()
  const { error } = useToast()
  const navigate = useNavigate()

  const [step, setStep] = useState(1)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({
    fullName: '', email: '', password: '', county: 'Nairobi', subRegion: '',
    ageGroup: 'adult', birthYear: '', interests: [], bio: ''
  })

  // Email verification state.
  const [otp, setOtp] = useState({ sent: false, code: '', devCode: '', emailToken: '', sending: false, checking: false })

  const set = (patch) => setForm((f) => ({ ...f, ...patch }))
  const setOtpState = (patch) => setOtp((o) => ({ ...o, ...patch }))
  const toggleInterest = (i) =>
    set({ interests: form.interests.includes(i) ? form.interests.filter((x) => x !== i) : [...form.interests, i] })

  const derivedAgeGroup = () => {
    const y = Number(form.birthYear)
    if (!y) return form.ageGroup
    const age = CURRENT_YEAR - y
    if (age < 18) return null
    if (age <= 25) return 'young'
    return 'adult'
  }

  const next = (e) => {
    e.preventDefault()
    const ag = derivedAgeGroup()
    if (step === 1) {
      if (!form.fullName || !form.email || form.password.length < 6) {
        error('Fill your name, a valid email and at least 6 characters for the password.'); return
      }
      setStep(2); return
    }
    if (step === 2) {
      if (!form.birthYear) { error('Please select your year of birth.'); return }
      if (!ag) { error('Men of Kenya is for men aged 18 and over.'); return }
      set({ ageGroup: ag })
      setStep(3); return
    }
    if (step === 3) {
      if (!otp.emailToken) { error('Please verify your email first.'); return }
      setStep(4); return
    }
  }

  const sendCode = async () => {
    if (!form.email.trim()) { error('Enter your email first.'); return }
    setOtpState({ sending: true })
    try {
      const res = await api.requestCode(form.email.trim())
      setOtpState({ sent: true, devCode: res?.devCode || '', emailToken: '', code: '' })
    } catch (err) {
      error(err.message || 'Could not send code. Please try again.')
    } finally {
      setOtpState({ sending: false })
    }
  }

  const checkCode = async () => {
    if (!otp.code || otp.code.length !== 6) { error('Enter the 6-digit code we emailed you.'); return }
    setOtpState({ checking: true })
    try {
      const res = await api.verifyCode(form.email.trim(), otp.code)
      setOtpState({ emailToken: res.emailToken })
    } catch (err) {
      error(err.message)
    } finally {
      setOtpState({ checking: false })
    }
  }

  const submit = async () => {
    if (!otp.emailToken) { error('Please verify your email first.'); return }
    setBusy(true)
    try {
      await register({
        fullName: form.fullName,
        email: form.email,
        password: form.password,
        county: form.county,
        subRegion: form.subRegion,
        ageGroup: form.ageGroup,
        interests: form.interests,
        bio: form.bio,
        emailToken: otp.emailToken
      })
      navigate('/feed')
    } catch (err) {
      error(err.message)
      setBusy(false)
    }
  }

  const underage = derivedAgeGroup() === null
  const verified = !!otp.emailToken

  return (
    <div className="auth-page auth-page-wide">
      <div className="auth-card">
        <Link to="/" className="auth-brand brand">
          <span className="brand-mark">M</span>
          <span className="brand-text"><strong>Men of Kenya</strong><small>MoK</small></span>
        </Link>
        <h1>Join the brotherhood</h1>
        <div className="steps">
          {[1, 2, 3, 4].map((s) => <span key={s} className={`step-dot ${step >= s ? 'on' : ''}`} />)}
          <span className="muted small">Step {step} of 4</span>
        </div>

        <form onSubmit={step < 4 ? next : (e) => { e.preventDefault(); submit() }} className="form">
          {step === 1 && (
            <>
              <label className="field">
                <span>Full name</span>
                <input required value={form.fullName} onChange={(e) => set({ fullName: e.target.value })} placeholder="e.g. Brian Otieno" />
              </label>
              <label className="field">
                <span>Email</span>
                <input type="email" required value={form.email} onChange={(e) => set({ email: e.target.value })} placeholder="you@example.com" />
              </label>
              <label className="field">
                <span>Password</span>
                <input type="password" required minLength={6} value={form.password}
                  onChange={(e) => set({ password: e.target.value })} placeholder="At least 6 characters" />
              </label>
            </>
          )}

          {step === 2 && (
            <>
              <label className="field">
                <span>Year of birth</span>
                <select required value={form.birthYear} onChange={(e) => set({ birthYear: e.target.value })}>
                  <option value="">Select year</option>
                  {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
                </select>
              </label>
              <label className="field">
                <span>County</span>
                <select value={form.county} onChange={(e) => set({ county: e.target.value, subRegion: '' })}>
                  <option value="">Select county</option>
                  {COUNTIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              {SUB_REGIONS[form.county] && (
                <label className="field">
                  <span>Area / Neighborhood (optional)</span>
                  <select value={form.subRegion} onChange={(e) => set({ subRegion: e.target.value })}>
                    <option value="">Select your area</option>
                    {SUB_REGIONS[form.county].map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                  <span className="muted small">Helps you find brothers nearby</span>
                </label>
              )}

              {underage ? (
                <div className="notice notice-amber">
                  <IconShield width={18} height={18} />
                  <div>
                    <strong>Men of Kenya is for men aged 18 and over.</strong> This keeps our community safe
                    and legally sound. Please come back when you are 18.
                  </div>
                </div>
              ) : (
                <div className="age-preview">
                  Your space: <strong>{AGE_GROUPS.find((a) => a.value === derivedAgeGroup())?.label || '—'}</strong>
                </div>
              )}
            </>
          )}

          {step === 3 && (
            <>
              <p className="muted small">We email a one-time code to <strong>{form.email || 'your address'}</strong> to confirm you are a real member. It keeps out bots and fake accounts — and it is completely free.</p>

              {!verified && (
                <button type="button" className="btn btn-ghost" onClick={sendCode} disabled={otp.sending}>
                  {otp.sending ? 'Sending…' : otp.sent ? 'Resend code' : 'Email me a code'}
                </button>
              )}

              {otp.sent && !verified && (
                <>
                  <label className="field">
                    <span>Enter the 6-digit code</span>
                    <input inputMode="numeric" maxLength={6} value={otp.code}
                      onChange={(e) => setOtpState({ code: e.target.value.replace(/\D/g, '') })} placeholder="123456" />
                  </label>
                  <button type="button" className="btn btn-primary" onClick={checkCode} disabled={otp.checking}>
                    {otp.checking ? 'Verifying…' : 'Verify code'}
                  </button>
                  {otp.devCode && (
                    <div className="notice notice-amber">
                      <IconShield width={18} height={18} />
                      <div><strong>Dev mode:</strong> email is not configured, so your code is <strong>{otp.devCode}</strong>.</div>
                    </div>
                  )}
                </>
              )}

              {verified && (
                <div className="notice">
                  <IconShield width={18} height={18} />
                  <div><strong>Email verified.</strong> {form.email} is confirmed.</div>
                </div>
              )}
            </>
          )}

          {step === 4 && (
            <>
              <div className="field">
                <span>What are you into? <em className="muted">(pick a few)</em></span>
                <div className="chip-grid">
                  {INTERESTS.map((i) => (
                    <Chip key={i} type="button" active={form.interests.includes(i)} onClick={() => toggleInterest(i)}>{i}</Chip>
                  ))}
                </div>
              </div>
              <label className="field">
                <span>Short intro <em className="muted">(optional)</em></span>
                <textarea rows={3} value={form.bio} onChange={(e) => set({ bio: e.target.value })}
                  placeholder="A line about you — what you do, what you are working on, what you need." />
              </label>
            </>
          )}

          <div className="form-actions">
            {step > 1 && <button type="button" className="btn btn-ghost" onClick={() => setStep(step - 1)}>Back</button>}
            <button className="btn btn-primary btn-grow" disabled={busy || (step === 2 && underage) || (step === 3 && !verified)}>
              {step < 4 ? 'Continue' : (busy ? 'Creating…' : 'Create my account')}
            </button>
          </div>
        </form>

        <p className="auth-alt">Already a member? <Link to="/login">Sign in</Link></p>
        <p className="form-note">By joining you agree to our <Link to="/guidelines">community rules</Link>, <Link to="/privacy">Privacy Policy</Link> and <Link to="/terms">Terms</Link>.</p>
      </div>
    </div>
  )
}

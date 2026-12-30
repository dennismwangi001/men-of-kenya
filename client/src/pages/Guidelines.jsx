import { Link } from 'react-router-dom'
import { useAuth } from '../auth'
import { IconCheck, IconClose, IconShield, IconPhone } from '../Icons'

const ALLOWED = [
  'Disagree honestly and respectfully — iron sharpens iron.',
  'Share your real experience, and keep others\u2019 stories private.',
  'Ask for help, and offer help in return.',
  'Support a brother\u2019s business, skills and growth.',
  'Report harm instead of retaliating.'
]

const NOT_ALLOWED = [
  'Harassment, threats or intimidation.',
  'Bullying, shaming or humiliating another man.',
  'Promoting violence or encouraging self-harm or suicide.',
  'Discrimination based on tribe, religion, disability, sexuality, class or politics.',
  'Scams, fraud or exploiting members.',
  'Sharing private information without permission.',
  'Recruiting people into criminal activity.',
  'Pretending to be a counsellor, investor, employer or official without verification.'
]

export default function Guidelines() {
  const { user } = useAuth()
  return (
    <div className="guidelines">
      <div className="guidelines-inner">
        <Link to={user ? '/feed' : '/'} className="back-link">← {user ? 'Back to home' : 'Back to MoK'}</Link>
        <h1>Community rules</h1>
        <p className="muted">
          Men of Kenya is a safe space for men. Safety is not about agreeing all the time — it is about removing
          abuse, intimidation and exploitation so every man can speak freely.
        </p>

        <div className="rules-grid">
          <section className="rules-card rules-yes">
            <h2><IconCheck width={20} height={20} /> We encourage</h2>
            <ul>{ALLOWED.map((x) => <li key={x}>{x}</li>)}</ul>
          </section>
          <section className="rules-card rules-no">
            <h2><IconClose width={20} height={20} /> We do not allow</h2>
            <ul>{NOT_ALLOWED.map((x) => <li key={x}>{x}</li>)}</ul>
          </section>
        </div>

        <section className="rules-card">
          <h2><IconShield width={20} height={20} /> How enforcement works</h2>
          <ol>
            <li>A member reports harmful behaviour.</li>
            <li>A moderator reviews the report.</li>
            <li>The accused member may respond where appropriate.</li>
            <li>MoK issues a warning, restriction, suspension or permanent ban.</li>
            <li>Serious cases are referred to the relevant authorities or professional services.</li>
          </ol>
        </section>

        <section className="rules-card">
          <h2><IconShield width={20} height={20} /> Who can join</h2>
          <ul>
            <li>Membership is for men aged 18 and over only.</li>
            <li>Each member confirms their email address with a one-time code when they join.</li>
            <li>MoK is a men-only space, and members confirm they are joining as men.</li>
            <li>There is no private messaging anywhere on MoK, which keeps every conversation in the open.</li>
            <li>Accounts that break these rules are removed, and serious cases are referred to the authorities.</li>
          </ul>
          <p className="muted small">
            Questions, appeals or requests? Email the MoK team at{' '}
            <a href="mailto:adminmok@gmail.com">adminmok@gmail.com</a>.
          </p>
        </section>

        <section className="crisis-inline">
          <IconPhone width={22} height={22} />
          <div>
            <strong>If you may hurt yourself or someone else, get human help now.</strong>
            <p>Emergency <b>999</b> or <b>112</b> &middot; Kenya Red Cross <b>1199</b> &middot; Befrienders Kenya <b>+254 722 178 177</b></p>
          </div>
        </section>
      </div>
    </div>
  )
}

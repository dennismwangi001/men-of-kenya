import { Link } from 'react-router-dom'
import {
  IconCircles, IconBriefcase, IconShield, IconCalendar, IconHeart, IconUser, IconCheck, IconSparkle
} from '../Icons'

const FEATURES = [
  { Icon: IconCircles, title: 'Men\u2019s Circles', text: 'Small, county-based groups where you actually know the brothers you talk to — not just a noisy feed.' },
  { Icon: IconHeart, title: 'A safe space to speak', text: 'Share honestly, or post anonymously. Talk about pressure, loss, money, family and identity without shame.' },
  { Icon: IconCalendar, title: 'Real meetups', text: 'Football, hikes, brunches, clean-ups and workshops. Belonging grows when men show up for each other.' },
  { Icon: IconBriefcase, title: 'Build income together', text: 'Find co-founders, suppliers and customers. Learn business, share tenders and grow legitimate ventures.' },
  { Icon: IconShield, title: 'Wellness support', text: 'Counsellor directories, peer support and crisis guidance. We take depression, anxiety and addiction seriously.' },
  { Icon: IconUser, title: 'Mentorship', text: 'Find a mentor or become one. Turn experience into guidance for the next generation of men.' }
]

const VALUES = [
  'Respect — every man is treated with dignity.',
  'Brotherhood — no man is against another here.',
  'Honesty — real talk, shared safely.',
  'Growth — better men, families and businesses.',
  'Safety — no harassment, scams or exploitation.',
  'Discretion — your story stays yours.'
]

export default function Landing() {
  return (
    <div className="landing">
      <header className="landing-nav">
        <div className="brand">
          <span className="brand-mark">M</span>
          <span className="brand-text"><strong>Men of Kenya</strong><small>MoK</small></span>
        </div>
        <div className="landing-nav-actions">
          <Link className="btn btn-ghost" to="/login">Sign in</Link>
          <Link className="btn btn-primary" to="/register">Join MoK</Link>
        </div>
      </header>

      <section className="hero">
        <div className="hero-inner">
          <span className="eyebrow"><IconSparkle width={16} height={16} /> A man&rsquo;s safe space, built in Kenya</span>
          <h1>Men who build each other<br />build the nation.</h1>
          <p className="hero-sub">
            Men of Kenya (MoK) is a trusted community for Kenyan men and young men to connect,
            speak honestly, find guidance, and create opportunity together.
          </p>
          <div className="hero-cta">
            <Link className="btn btn-primary btn-lg" to="/register">Create your account</Link>
            <Link className="btn btn-outline btn-lg" to="/guidelines">Read our values</Link>
          </div>
          <div className="hero-stats">
            <div><strong>47</strong><span>Counties</span></div>
            <div><strong>18+</strong><span>Men only</span></div>
            <div><strong>0</strong><span>Judgement</span></div>
          </div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="blob blob-1" />
          <div className="blob blob-2" />
          <div className="hero-card">
            <div className="hero-card-row"><span className="dot" /><span className="bar w70" /></div>
            <div className="hero-card-row"><span className="dot alt" /><span className="bar w45" /></div>
            <div className="hero-card-row"><span className="dot gold" /><span className="bar w60" /></div>
          </div>
        </div>
      </section>

      <section className="section">
        <h2 className="section-title">What you get inside</h2>
        <p className="section-sub">Everything here is designed to help men bond, grow and escape the isolation that fuels depression and stress.</p>
        <div className="feature-grid">
          {FEATURES.map(({ Icon, title, text }) => (
            <article className="feature" key={title}>
              <span className="feature-icon"><Icon width={22} height={22} /></span>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="section section-alt">
        <div className="values-wrap">
          <div>
            <h2 className="section-title">Our values keep every man safe</h2>
            <p className="section-sub">
              MoK is a space where honest disagreement is welcome — but abuse, intimidation,
              scams and exploitation are not. Break the values and you are out.
            </p>
            <ul className="value-list">
              {VALUES.map((v) => (
                <li key={v}><IconCheck width={18} height={18} /><span>{v}</span></li>
              ))}
            </ul>
            <Link className="btn btn-primary" to="/guidelines">See the full community rules</Link>
          </div>
          <div className="safety-card">
            <h3>Your safety comes first</h3>
            <p>
              MoK is for men aged 18 and over, and every member confirms their email address. There is no
              private messaging, so nothing leaves the community's sight. Reports go to trained moderators,
              and serious welfare concerns are escalated to professionals.
            </p>
            <p className="muted small">
              If you may hurt yourself or someone else, contact emergency services or a trusted person now:
              Emergency 999 / 112 &middot; Kenya Red Cross 1199 &middot; Befrienders Kenya +254 722 178 177.
            </p>
          </div>
        </div>
      </section>

      <section className="cta-band">
        <h2>There is a brotherhood waiting for you.</h2>
        <p>Join men from all over Kenya. Share your story. Build something that lasts.</p>
        <Link className="btn btn-light btn-lg" to="/register">Join Men of Kenya</Link>
      </section>

      <footer className="landing-footer">
        <div className="brand">
          <span className="brand-mark">M</span>
          <span className="brand-text"><strong>Men of Kenya</strong><small>MoK</small></span>
        </div>
        <p className="muted small">
          MoK is a community platform and is not a substitute for professional emergency, medical or mental-health care.
        </p>
        <nav className="footer-links">
          <Link to="/guidelines">Community rules</Link>
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
          <Link to="/login">Sign in</Link>
          <Link to="/register">Join</Link>
          <a href="mailto:adminmok@gmail.com">Contact us</a>
        </nav>
      </footer>
    </div>
  )
}

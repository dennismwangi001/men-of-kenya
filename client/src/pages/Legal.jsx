import { Link } from 'react-router-dom'

const EFFECTIVE = '1 January 2027'
const CONTACT = 'adminmok@gmail.com'

function Shell({ title, children }) {
  return (
    <div className="page legal-page">
      <div className="page-head">
        <div>
          <h1 className="page-title">{title}</h1>
          <p className="muted small">Last updated: {EFFECTIVE}</p>
        </div>
      </div>
      <article className="legal-body">{children}</article>
      <nav className="footer-links legal-nav">
        <Link to="/privacy">Privacy Policy</Link>
        <Link to="/terms">Terms of Use</Link>
        <Link to="/guidelines">Community rules</Link>
        <Link to="/">Home</Link>
      </nav>
    </div>
  )
}

export function Privacy() {
  return (
    <Shell title="Privacy Policy">
      <p>
        Men of Kenya (“MoK”, “we”, “us”) is a community for men aged 18 and over. This notice explains what
        personal data we collect, why, and the rights you have under the <strong>Kenya Data Protection Act, 2019</strong>.
      </p>

      <h2>1. Data we collect</h2>
      <ul>
        <li><strong>Account:</strong> your name, email address, county and (optionally) area/neighbourhood, age group, interests and a short bio.</li>
        <li><strong>Verification:</strong> a one-time code tied to your email. We do not keep the code after it is used.</li>
        <li><strong>Content you post:</strong> text, photos and voice notes you choose to share, and which circles or events you join.</li>
        <li><strong>Technical:</strong> basic log data needed to run and secure the service.</li>
      </ul>

      <h2>2. Why we use it</h2>
      <ul>
        <li>To create and secure your account and verify you are a real person.</li>
        <li>To show you posts, circles, events and brothers near you.</li>
        <li>To keep the community safe (handling reports and abuse).</li>
      </ul>
      <p>We do not sell your personal data, and we do not use it for advertising.</p>

      <h2>3. Anonymous posts</h2>
      <p>
        When you post anonymously, your name and photo are not shown to other members. Your account still owns
        the post so it can be moderated and removed if it breaks our rules.
      </p>

      <h2>4. Who we share it with</h2>
      <p>We use trusted service providers (processors) strictly to run MoK:</p>
      <ul>
        <li><strong>Brevo</strong> — to send verification and password-reset emails.</li>
        <li><strong>Turso</strong> — hosted database where your data is stored.</li>
        <li><strong>Render</strong> — application hosting.</li>
      </ul>
      <p>We may disclose data if required by Kenyan law or to protect someone from serious harm.</p>

      <h2>5. How long we keep it</h2>
      <p>
        We keep your data while your account is active. When you delete your account, we remove your personal
        data, except where we must keep a record for legal or safety reasons.
      </p>

      <h2>6. Your rights</h2>
      <p>Under the Data Protection Act, 2019 you may ask to:</p>
      <ul>
        <li>access the personal data we hold about you;</li>
        <li>correct data that is inaccurate;</li>
        <li>delete your data;</li>
        <li>object to or restrict certain processing; and</li>
        <li>complain to the Office of the Data Protection Commissioner (ODPC).</li>
      </ul>
      <p>To exercise any right, email us at <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>

      <h2>7. Children</h2>
      <p>MoK is strictly for adults aged 18 and over. We do not knowingly collect data from anyone under 18.</p>

      <h2>8. Changes</h2>
      <p>We may update this notice. Material changes will be shown in the app.</p>

      <h2>9. Contact</h2>
      <p>Questions or requests: <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>
    </Shell>
  )
}

export function Terms() {
  return (
    <Shell title="Terms of Use">
      <p>
        By creating an account or using Men of Kenya (“MoK”) you agree to these terms. If you do not agree,
        please do not use the service.
      </p>

      <h2>1. Who can join</h2>
      <p>
        MoK is for men aged <strong>18 and over</strong>. By joining you confirm you are 18 or older and that the
        information you give is true.
      </p>

      <h2>2. Your account</h2>
      <p>
        Keep your password private. You are responsible for activity on your account. One account per person.
      </p>

      <h2>3. Our community rules</h2>
      <p>
        You agree to follow our <Link to="/guidelines">community rules</Link>. In short: respect every brother,
        no harassment, hate, threats, scams, impersonation or sharing anyone’s private information.
      </p>

      <h2>4. Your content</h2>
      <p>
        You own what you post. By posting, you give MoK permission to display it inside the community. Do not
        post content that is illegal or that belongs to someone else without permission.
      </p>

      <h2>5. Moderation</h2>
      <p>
        We may review, hide or remove content, and suspend or remove accounts that break these terms or put
        members at risk.
      </p>

      <h2>6. Not professional advice</h2>
      <p>
        MoK is a peer community. It is <strong>not</strong> a substitute for emergency, medical, legal,
        financial or mental-health care. If you are in danger, contact the emergency services or the helplines
        listed in <Link to="/support">Support</Link>.
      </p>

      <h2>7. Availability</h2>
      <p>The service is provided “as is”. We work to keep it running but cannot promise it will always be available or error-free.</p>

      <h2>8. Liability</h2>
      <p>
        To the extent allowed by Kenyan law, MoK is not liable for content posted by members or for decisions
        you make based on it.
      </p>

      <h2>9. Changes and contact</h2>
      <p>
        We may update these terms; continued use means you accept the update. Questions:
        <a href={`mailto:${CONTACT}`}> {CONTACT}</a>.
      </p>
    </Shell>
  )
}

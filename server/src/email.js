'use strict';

require('./env'); // load server/.env before reading any env vars

/*
 * Pluggable email sender for signup verification.
 *
 * Nothing is configured by default, so in development the verification code is
 * logged to the server console and returned by the API (response field
 * `devCode`) instead of being emailed. This keeps signup completely free while
 * you are building.
 *
 * To send real emails (still free at low volume), copy `server/.env.example` to
 * `server/.env`, pick a provider and add its key, then restart the server:
 *
 *   Resend (free 100/day):  EMAIL_PROVIDER=resend  RESEND_API_KEY=...
 *   Brevo  (free 300/day):  EMAIL_PROVIDER=brevo   BREVO_API_KEY=...
 *   Both also need:         EMAIL_FROM=Men of Kenya <no-reply@yourdomain>
 */

const PROVIDER = (process.env.EMAIL_PROVIDER || '').toLowerCase();
const FROM = process.env.EMAIL_FROM || 'Men of Kenya <no-reply@menofkenya.co.ke>';

function isConfigured() {
  if (PROVIDER === 'resend') return Boolean(process.env.RESEND_API_KEY);
  if (PROVIDER === 'brevo') return Boolean(process.env.BREVO_API_KEY);
  return false;
}

async function sendEmail(to, subject, text, html) {
  if (!isConfigured()) {
    console.log(`[email:dev] to ${to}\n  subject: ${subject}\n  ${String(text).split('\n').join('\n  ')}`);
    return { delivered: false, dev: true };
  }

  if (PROVIDER === 'resend') {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ from: FROM, to, subject, text, html })
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(`Resend responded ${res.status}: ${data?.message || ''}`);
    return { delivered: true, dev: false, provider: 'resend' };
  }

  if (PROVIDER === 'brevo') {
    // EMAIL_FROM may look like "Men of Kenya <no-reply@yourdomain>".
    const match = FROM.match(/^\s*(.*?)\s*<(.+)>\s*$/);
    const sender = match
      ? { name: match[1].replace(/^"|"$/g, ''), email: match[2] }
      : { email: FROM };

    console.log('[email:brevo] sending to', to, 'from', sender);
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': process.env.BREVO_API_KEY,
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify({ sender, to: [{ email: to }], subject, textContent: text, htmlContent: html })
    });
    const data = await res.json().catch(() => null);
    console.log('[email:brevo] response', res.status, data);
    if (!res.ok) throw new Error(`Brevo responded ${res.status}: ${data?.message || ''}`);
    return { delivered: true, dev: false, provider: 'brevo' };
  }

  throw new Error('Unknown EMAIL_PROVIDER');
}

module.exports = { sendEmail, isConfigured, PROVIDER };

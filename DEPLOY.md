# Deploying Men of Kenya — Render + Turso (all free)

Two Render services + one free Turso database.

| Piece | Where | Cost |
|-------|-------|------|
| Backend API | Render Web Service (Root Dir: `server`) | Free |
| Frontend | Render Static Site (Root Dir: `client`) | Free |
| Database | **Turso** (hosted libSQL) | Free |
| Email | Brevo (300/day) | Free |

> **Why Turso?** Render's free tier has an **ephemeral disk** — the local SQLite
> file is wiped on every redeploy/restart. Turso stores the database off-instance,
> so member data survives. Without Turso you **will lose all data**.

---

## Step 1 — Create the Turso database

1. Sign up free at https://turso.tech (GitHub login works).
2. Create a database (any name, pick the region closest to you, e.g. `aws-eu-west-1` or `aws-us-east-1`).
3. Copy the **Database URL** — looks like `libsql://mok-xxxx.turso.io`.
4. Create an **auth token** for that database and copy it.

You now have two values:
- `TURSO_DATABASE_URL` = `libsql://...`
- `TURSO_AUTH_TOKEN` = `eyJ...`

---

## Step 2 — Backend service (Render)

Already deployed. Add the two Turso variables:

**Render → men-of-kenya → Environment → Add Environment Variable**

```
TURSO_DATABASE_URL=libsql://your-db.turso.io
TURSO_AUTH_TOKEN=eyJ...
```

Full list of backend env vars:

```
MOK_JWT_SECRET=<a long random string>
EMAIL_PROVIDER=brevo
EMAIL_FROM=Men of Kenya <adminmok@gmail.com>
BREVO_API_KEY=xkeysib-...
TURSO_DATABASE_URL=libsql://...
TURSO_AUTH_TOKEN=eyJ...
```

Service settings:
- **Root Directory**: `server`
- **Build Command**: `npm install`
- **Start Command**: `node src/index.js`
- **Instance Type**: Free

After saving, Render redeploys. Check the log for:
`[db] connected to Turso: libsql://...`
and `/api/health` should show `"database":"turso"`.

---

## Step 3 — Frontend service (Render)

Static Site settings:
- **Root Directory**: `client`
- **Build Command**: `npm install && npm run build`
- **Publish Directory**: `dist`
- **Environment**: `VITE_API_URL=https://men-of-kenya.onrender.com/api`

> If the build fails with "Empty build command" or "Publish directory dist does not exist",
> the Build Command is blank — set it to `npm install && npm run build`.

---

## Step 4 — Brevo sender

1. https://app.brevo.com/senders/list → **Add a sender** (`adminmok@gmail.com`) → verify via the email Brevo sends you.
2. https://app.brevo.com/security/authorised_ips → make sure **API keys** is **Deactivated** (so Render's IP is not blocked).

---

## Step 5 — Test

1. Open the frontend URL → register with a real email.
2. The code should arrive within seconds (check Spam/Promotions too).
3. Complete signup, post something, open the admin panel.

---

## Costs

- Render backend: free (750 hrs/month; sleeps after 15 min idle → first request slow)
- Render frontend: free
- Turso: free tier (500 databases, 9 GB, plenty for launch)
- Brevo: 300 emails/day free
- Domain (optional): `menofkenya.co.ke` ~KES 1,500/year

---

## Troubleshooting

- **Data disappears after deploy** → `TURSO_DATABASE_URL` not set (or wrong).
- **"code sent" but no email** → Brevo sender not validated, or IP restriction still on.
- **Frontend shows API errors** → backend asleep (wait ~50s) or `VITE_API_URL` wrong.
- **"Cannot read properties of null (reading 'devCode')"** → backend was unreachable; retry.

---

## Keeping it awake (optional, free)

Use https://uptimerobot.com to ping `https://men-of-kenya.onrender.com/api/health`
every 5 minutes — keeps the free backend warm.

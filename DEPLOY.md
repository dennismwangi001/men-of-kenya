# Deploying Men of Kenya to Render (Free Tier)

## Overview

This guide deploys the MoK app to **Render** (free tier):
- Backend: Node.js web service (port 4000)
- Frontend: Static site (built React app)
- Database: SQLite (stored locally on the server)

**Free tier limits:**
- 750 hours/month (~31 days of uptime)
- 512 MB RAM
- SQLite database persists on disk

---

## Step 1: Prepare Your Repository

1. **Push your code to GitHub** (if not already done):
   ```bash
   git init
   git add .
   git commit -m "Initial commit - Men of Kenya MVP"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/men-of-kenya.git
   git push -u origin main
   ```

2. **Make sure `.env` is NOT committed** (check `.gitignore` includes `.env`)

---

## Step 2: Create Render Account

1. Go to https://render.com
2. Sign up with GitHub (free tier)
3. Verify your email

---

## Step 3: Deploy Backend (Node.js API)

1. Click **New +** → **Web Service**

2. **Connect your repository**:
   - Select your GitHub account
   - Choose the `men-of-kenya` repository

3. **Configure the service**:
   - **Name**: `mok-api`
   - **Environment**: `Node`
   - **Build Command**: `cd server && npm install`
   - **Start Command**: `cd server && node src/index.js`
   - **Instance Type**: `Free`

4. **Environment Variables** (click "Add Environment Variable"):
   ```
   NODE_ENV=production
   MOK_DB=data/mok.db
   JWT_SECRET=your-secret-key-change-this-in-production
   EMAIL_PROVIDER=brevo
   EMAIL_FROM=Men of Kenya <adminmok@gmail.com>
   BREVO_API_KEY=xkeysib... (your Brevo API key)
   ```

5. Click **Create Web Service**

6. Wait 2-3 minutes for build to complete. You'll see a URL like:
   `https://mok-api.onrender.com`

---

## Step 4: Deploy Frontend (Static Site)

1. Click **New +** → **Static Site**

2. **Connect your repository**:
   - Same GitHub repo

3. **Configure**:
   - **Name**: `mok-frontend`
   - **Build Command**: `cd client && npm install && npm run build`
   - **Publish Directory**: `client/dist`
   - **Instance Type**: `Free`

4. **Environment Variables**:
   ```
   VITE_API_URL=https://mok-api.onrender.com/api
   ```

5. **Add a redirect rule** (Settings → Headers):
   - Path: `/api/*`
   - Header: `Rewrite`
   - Value: `/api/$1`

6. Click **Create Static Site**

7. Wait 1-2 minutes. You'll get a URL like:
   `https://mok-frontend.onrender.com`

---

## Step 5: Update Frontend to Use Production API

The client currently proxies `/api` to `localhost:4000`. For production:

1. Edit `client/src/api.js`:
   ```js
   const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
   
   async function request(path, { method = 'GET', body, auth = true } = {}) {
     const url = API_BASE + path;
     // ... rest of the function, use `url` instead of `/api${path}`
   }
   ```

2. Rebuild and redeploy the static site.

---

## Step 6: Test the Deployment

1. Visit `https://mok-frontend.onrender.com`
2. Try signing up with a test email
3. Check that you receive the verification email from Brevo
4. Complete signup and verify the feed loads

---

## Step 7: (Optional) Custom Domain

1. Buy a domain (e.g., `menofkenya.co.ke` ~KES 1,500/year)
2. In Render: **Settings** → **Custom Domain** → Add your domain
3. Update your domain's DNS records (Render provides the CNAME)
4. Wait 1-24 hours for DNS propagation

---

## Troubleshooting

### "Service crashed after 15 seconds"
- Check logs: **View Logs** tab
- Common issue: Missing environment variables
- Fix: Add all required vars in **Environment** tab

### Frontend can't reach API
- Check `VITE_API_URL` is set correctly
- Verify CORS is enabled on backend (it is by default in your code)

### Emails not sending
- Verify `BREVO_API_KEY` is correct
- Check Brevo dashboard for sent emails
- In dev mode (no key), codes are logged to console

---

## Costs

**Free forever** on Render's free tier:
- Backend: 750 hours/month (enough for 24/7 uptime)
- Frontend: Unlimited
- Brevo: 300 emails/day free

If you exceed 750 hours, the service spins down until next month.

---

## Next Steps After Deployment

1. **Seed initial data** (circles, guidelines) via the admin panel
2. **Create admin account** directly in the database or via signup + promote in admin panel
3. **Set up monitoring** (UptimeRobot free tier pings your site)
4. **Add WhatsApp channel** later (as discussed)

---

## Backup Your Database

SQLite is a single file. To backup:

```bash
# On Render (via SSH or admin panel export)
wget https://mok-api.onrender.com/api/admin/backup
```

Add a backup endpoint in your admin routes if needed.

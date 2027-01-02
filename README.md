# Men of Kenya (MoK)

A trusted online community for Kenyan men (18+) to speak honestly, find brotherhood,
and build opportunity together — without the noise and judgement of social media.

- **Purpose:** fight isolation among men; make it normal to talk about money, work,
  fatherhood, faith, health and hard days.
- **Safety first:** 18+ only, email-verified members, **no private messaging** — every
  conversation happens in the open where it can be moderated.

**Live URLs**

| Where | URL |
|-------|-----|
| Web app | https://men-of-kenya-frontend.onrender.com |
| API | https://men-of-kenya.onrender.com/api (`/api/health` for status) |

---

## Contents

1. [Feature overview](#1-feature-overview)
2. [Who's who (roles)](#2-whos-who-roles)
3. [Tech stack](#3-tech-stack)
4. [Run it locally](#4-run-it-locally)
5. [Environment variables](#5-environment-variables)
6. [Project structure](#6-project-structure)
7. [API reference](#7-api-reference)
8. [Data model](#8-data-model)
9. [npm scripts](#9-npm-scripts)
10. [Docs index](#10-docs-index)
11. [Ground rules for contributors](#11-ground-rules-for-contributors)

---

## 1. Feature overview

| Area | What it does |
|------|--------------|
| **Accounts & safety** | Email-verified signup with a one-time code, 18+ confirmation, password reset, no private messaging. |
| **Home feed** | Posts with text, a photo, or a voice note; reactions, comments, and categories. A daily prompt encourages honest sharing. |
| **Circles** | Topic-based groups members can join/leave (business, fitness, fatherhood, recovery, faith…). Some circles are age-targeted. |
| **Meetups** | Member-created gatherings with date, place and capacity; join/leave, cancel. |
| **Chat** | One **General** room, a room per **county**, and a room per **sub-county/area** (e.g. *Chuka · Tharaka-Nithi*). Messages refresh live; staff can remove messages. |
| **Opportunities** | Members post work, gigs, and mentorship; others express interest. Posts can be opened/closed. |
| **Brothers directory** | Find members by county and interest. |
| **Support** | Resource library, including crisis helplines. |
| **Notifications** | In-app alerts (replies, reactions, staff announcements). |
| **Staff console** | Admin + moderator panel: Reports, Members, Circles, Meetups, Safety, Content, Announce. |

---

## 2. Who's who (roles)

| Role | Can do |
|------|--------|
| `member` | Everything a normal user does — post, join circles, chat, RSVP, express interest. |
| `moderator` | Everything a member can do **plus** the full staff console (`/admin`). |
| `admin` | Everything a moderator can do **plus** promoting members to moderator. |

Two further flags on a user: `is_founding` (a founding-member badge) and `is_demo`
(seeded demo accounts that can be purged before launch with `npm run purge-demo`).

> Registration is open to anyone 18+; staff roles are granted from inside the app.

---

## 3. Tech stack

| Layer | Choice |
|-------|--------|
| Frontend | React 18 + Vite 5, React Router 6 (plain CSS, no UI kit) |
| Backend | Node.js + Express 4 (CommonJS) |
| Database | `node:sqlite` **locally** / **Turso** (hosted libSQL) in production |
| Auth | JWT (`jsonwebtoken`) + `bcryptjs` password hashing |
| Email | Brevo (free tier, 300/day); Resend optional |
| Hosting | Render — one Web Service (API) + one Static Site (client) |
| Media | Photos and voice notes stored as data URLs in the DB (no file server) |

**Why Turso?** Render's free tier has an ephemeral disk, so a local SQLite file is
wiped on every deploy. Turso keeps the database off-instance. Without it, all data is
lost on redeploy. See [DEPLOY.md](DEPLOY.md).

---

## 4. Run it locally

Requires **Node.js 20+**.

```bash
# 1. Install everything (root + server + client)
npm run install:all

# 2. Create and fill the database (first run only; add --force to reset)
npm run seed

# 3. Start the API (:4000) and the web app (:5173) together
npm run dev
```

Open http://localhost:5173. In development the client proxies `/api` to
`http://localhost:4000` (see `client/vite.config.js`), so **no environment variables
are needed locally**.

To reset the database back to seed data at any time:

```bash
npm run seed -- --force     # wipes and reseeds (keeps demo accounts)
npm run purge-demo          # removes demo accounts before public launch
```

---

## 5. Environment variables

Environment variables live in **`server/.env`** locally, and in the Render dashboard
for production. The server copies the file at boot (see `server/src/env.js`).

| Variable | Required | Notes |
|----------|----------|-------|
| `PORT` | no | API port. Defaults to `4000`. |
| `MOK_DB` | no | Path to a local SQLite file. Ignored when Turso is set. |
| `MOK_JWT_SECRET` | **yes in production** | Long random string used to sign login/verification tokens. Falls back to a dev secret if unset. |
| `TURSO_DATABASE_URL` | prod | `libsql://…` — switches the DB from local SQLite to Turso. |
| `TURSO_AUTH_TOKEN` | prod | One line, no quotes/spaces. A malformed token causes a `JWT error: Base64 error`. |
| `EMAIL_PROVIDER` | no | `brevo` (default) or `resend`. |
| `EMAIL_FROM` | yes for email | e.g. `Men of Kenya <adminmok@gmail.com>` — must be a verified sender. |
| `BREVO_API_KEY` | yes for email | Brevo API key. |
| `RESEND_API_KEY` | no | Only if using Resend. |

Client variable (build-time, set on the Render **static site**):

| Variable | Notes |
|----------|-------|
| `VITE_API_URL` | e.g. `https://men-of-kenya.onrender.com/api`. Defaults to `/api`. |

> **Never commit real secrets.** `server/.env` is for local use only — keep the
> production values in Render's environment settings.

---

## 6. Project structure

```
.
├── server/                      # Express API
│   ├── src/
│   │   ├── index.js             # app bootstrap, route mounting, static client
│   │   ├── db.js                # schema, migrations, SQLite ⇄ Turso switch
│   │   ├── seed.js              # demo data (run with `npm run seed`)
│   │   ├── auth.js              # JWT, requireAuth / requireStaff
│   │   ├── email.js             # Brevo / Resend wrappers
│   │   ├── notify.js            # in-app notifications helper
│   │   ├── util.js              # safeUser, audience rules, helpers
│   │   ├── counties.js          # 47 counties + sub-region areas
│   │   └── routes/              # one file per feature (see API reference)
│   └── .env                     # local secrets (not committed)
│
├── client/                      # React app (Vite)
│   ├── src/
│   │   ├── main.jsx / App.jsx   # entry + routes (Protected / StaffOnly guards)
│   │   ├── api.js               # typed wrapper around fetch
│   │   ├── auth.jsx             # auth context (user, login, isStaff…)
│   │   ├── ui.jsx               # shared UI: Avatar, Modal, Spinner, toasts…
│   │   ├── constants.js         # counties, sub-regions, interests, categories
│   │   ├── styles.css           # all styling
│   │   ├── components/          # Layout, Composer, PostCard, ReportDialog
│   │   └── pages/               # one file per screen (Feed, Circles, Chat…)
│   └── public/                  # static assets (e.g. landing.png)
│
├── DEPLOY.md                    # Render + Turso deployment guide
├── LAUNCH-POST.md               # launch caption / copy
└── docs/                        # this manual + guidelines
```

---

## 7. API reference

Base URL: `/api`. All request/response bodies are JSON. Authenticated routes expect
`Authorization: Bearer <token>`. Endpoints marked **staff** require an admin or
moderator token.

**Health**

| Method | Path | Notes |
|--------|------|-------|
| GET | `/health` | `{ ok, service, email: configured\|dev, database: turso\|local }` |

**Auth** (`/auth`)

| Method | Path | Notes |
|--------|------|-------|
| GET | `/meta` | Service metadata (counties, age groups…). |
| POST | `/request-code` | Email a signup code. |
| POST | `/verify-code` | Check a signup code. |
| POST | `/register` | Create the account, returns `{ token, user }`. |
| POST | `/login` | Returns `{ token, user }`. |
| GET | `/me` | Current user. |
| PATCH | `/me` | Update profile. |
| POST | `/request-reset` | Email a reset link. |
| POST | `/reset-password` | Set a new password from a reset token. |

**Posts** (`/posts`)

| Method | Path | Notes |
|--------|------|-------|
| GET | `/` | Feed (`?category=`, `?group=`, `?q=`…). |
| GET | `/:id` | Single post with comments. |
| POST | `/` | Create (text, `imageUrl`, or voice note). |
| POST | `/:id/like` | React. |
| POST | `/:id/comments` | Comment. |
| DELETE | `/:id` | Delete own post (staff can remove any). |

**Circles** (`/groups`) · **Meetups** (`/events`)

| Method | Path | Notes |
|--------|------|-------|
| GET | `/groups` · `/groups/:id` | List / one circle. |
| POST | `/groups` | Create. |
| POST | `/groups/:id/join` | Join or leave. |
| GET | `/events` · `/events/:id` | List / one meetup. |
| POST | `/events` | Create. |
| POST | `/events/:id/attend` | RSVP toggle. |
| DELETE | `/events/:id` | Cancel. |

**Opportunities** (`/opportunities`)

| Method | Path | Notes |
|--------|------|-------|
| GET | `/` | List (`?type=`, `?county=`…). |
| POST | `/` | Create. |
| POST | `/:id/interest` | Express / withdraw interest. |
| PATCH | `/:id` | Open/close. |
| DELETE | `/:id` | Delete. |

**Chat** (`/chat`)

| Method | Path | Notes |
|--------|------|-------|
| GET | `/messages?room=&after=` | Rooms: `general`, `county:<name>`, `area:<county>\|<sub>`. `after` returns only newer messages. |
| POST | `/messages` | Send `{ room, content }`. |
| DELETE | `/messages/:id` | **staff** — soft-remove a message. |

**Other member features**

| Method | Path | Notes |
|--------|------|-------|
| GET | `/directory` | Brothers directory (`?county=`, `?interest=`). |
| GET | `/resources` | Support resources (public). |
| GET | `/prompt` | Daily prompt (public). |
| POST | `/reports` | Report content. |
| GET | `/reports/mine` | My reports. |
| GET | `/notifications` · `/notifications/unread` | List / unread count. |
| POST | `/notifications/read` | Mark read. |

**Staff console** (`/admin`) — every route below requires an admin/moderator token

| Method | Path | Notes |
|--------|------|-------|
| GET | `/stats` | Dashboard counters. |
| GET | `/reports` · PATCH `/reports/:id` | Review reports. |
| GET | `/users` · PATCH `/users/:id` | Members: suspend / reactivate / promote. |
| GET · POST | `/groups` | List / create circles. |
| PATCH · DELETE | `/groups/:id` | Edit / delete a circle. |
| GET · POST | `/events` | List / create meetups. |
| PATCH · DELETE | `/events/:id` | Edit / cancel / delete. |
| GET · POST | `/resources` | List / create support resources. |
| PATCH · DELETE | `/resources/:id` | Edit / delete. |
| GET | `/content` | Browse posts (`?status=`, `?q=`). |
| PATCH | `/content/posts/:id` | Set a post `visible` / `hidden` / `removed`. |
| POST | `/announce` | Broadcast a notification to all active members. |

---

## 8. Data model

Stored in one database (local SQLite file or Turso). **15 tables:**

`users`, `groups` (circles), `group_members`, `posts`, `comments`, `post_likes`,
`events` (meetups), `event_attendees`, `reports`, `resources`, `opportunities`,
`opportunity_interests`, `email_verifications`, `notifications`, `messages`.

Schema and additive migrations live in `server/src/db.js`. New columns are added with
`ALTER TABLE` guarded by a `PRAGMA table_info` check, so existing databases upgrade in
place on boot.

---

## 9. npm scripts

Run from the project root.

| Script | What it does |
|--------|--------------|
| `npm run install:all` | Install root + server + client dependencies. |
| `npm run dev` | Run API and client together (hot reload). |
| `npm start` | Run the API in production mode (serves the built client if present). |
| `npm run seed` | Seed the database. `-- --force` wipes and reseeds. |
| `npm run purge-demo` | Remove demo accounts before public launch. |

Inside `server/`: `dev` (watch mode), `start`, `seed`, `purge-demo`.

---

## 10. Docs index

| Document | What it covers |
|----------|----------------|
| **README.md** (this file) | Overview, setup, env vars, API reference, data model. |
| [DEPLOY.md](DEPLOY.md) | Deploying to Render + Turso, troubleshooting, keeping it awake. |
| [docs/ADMIN-MANUAL.md](docs/ADMIN-MANUAL.md) | Step-by-step staff manual: the console, moderation, routines. |
| [docs/COMMUNITY-GUIDELINES.md](docs/COMMUNITY-GUIDELINES.md) | The rules members agree to; shareable version of the in-app page. |
| [LAUNCH-POST.md](LAUNCH-POST.md) | Launch caption and posting plan. |

---

## 11. Ground rules for contributors

- **Data safety:** never assume a redeploy keeps data — Turso must be configured in
  production (see [DEPLOY.md](DEPLOY.md)).
- **Secrets:** never commit `.env` or paste tokens into code, docs, or chat. Rotate any
  secret that is ever exposed.
- **Migrations:** change the schema additively in `server/src/db.js` so live databases
  upgrade on boot without data loss.
- **Respect members:** this is a men's wellbeing community. Features should protect
  anonymity, safety and the "everything in the open" principle.



# Men of Kenya — Admin & Moderator manual

A step-by-step guide to running the community from the staff console. No coding
required — everything below happens inside the app at **`/admin`**.

> **Who this is for:** members with the `moderator` or `admin` role. Moderators can do
> everything here except promote other members to moderator (that is admin-only).
> See [README §2 — Who's who](../README.md#2-whos-who-roles).

---

## 1. Getting in

1. Sign in with your staff account.
2. The **Admin** item appears in the navigation (or go straight to `/admin`).
3. If you don't see it, your account is a normal `member` — ask an admin to promote you
   (see [Members tab](#4-members-tab)).

The page opens on a dashboard of counters (active members, live posts, circles,
upcoming events, open reports, verified emails) followed by seven tabs:

| Tab | Use it to |
|-----|-----------|
| **Reports** | Review what members have flagged and take action. |
| **Members** | Search members; suspend, reactivate, or change roles. |
| **Circles** | Create, edit and delete topic circles. |
| **Meetups** | Create, edit, cancel and delete gatherings. |
| **Safety** | Manage the crisis lines and wellbeing resources on the Support page. |
| **Content** | Browse posts and hide/remove/restore them. |
| **Announce** | Post an official update and notify every active member. |

Every action is backed by an `/api/admin/*` endpoint and requires a staff token.
Ordinary members cannot reach these routes.

---

## 2. Daily routine (suggested)

1. **Reports** → filter `open`, work the queue to zero.
2. **Content** → skim new posts for anything harmful.
3. **Members** → handle any weekend/late signups or suspended accounts.
4. **Announce** → only when there is real news; don't over-notify.

---

## 3. Reports tab

Filter the queue with the chips: `open · reviewing · resolved · dismissed · all`.

Each report card shows the reason, the target type, an excerpt of the reported
content, and the reporter's note. Buttons:

| Button | Result |
|--------|--------|
| **Dismiss** | Closes the report as `dismissed` — no action on the member. |
| **Hide content** | Hides the reported content and resolves the report. |
| **Warn member** | Sends a warning and resolves the report. |
| **Suspend** | Suspends the member's account and resolves the report. |
| **Ban** | Bans the member and resolves the report. |

Escalation should match the harm, in line with the community rules — see
[COMMUNITY-GUIDELINES.md](COMMUNITY-GUIDELINES.md#how-enforcement-works). Serious
threats (violence, self-harm, exploitation) should be referred to the authorities.

---

## 4. Members tab

Search by **name or email**, then act from the row:

- **Suspend / Reactivate** — flip a member between `active` and `suspended`.
- **Make mod / Remove mod** — change a member's role between `member` and `moderator`
  (**admin only**).

Rows show the member's county, age space, role, status and a *Founding member* badge
where it applies. Promoting a member to `admin` itself is not offered in the UI —
that is done directly in the database by a maintainer.

---

## 5. Circles tab

- **New circle** — set name, description, county (or *National*), topic, who can join
  (Everyone / Young men 18–25 / Adult men 26+), and a minimum age (18+).
- **Edit** — change any of the above.
- **Delete** — removes the circle; members are removed from it. Confirmation required.

Each card shows how many members and posts the circle has, so you can spot dead or
empty circles and tidy them.

---

## 6. Meetups tab

- **New meetup** — set title, description, county (or *National / Online*), venue or
  meeting point, date & time, maximum attendees (0 = unlimited), and cost.
- **Edit** — change any of the above.
- **Cancel / Republish** — toggle the meetup's `published` / `cancelled` status.
- **Delete** — removes the meetup. Confirmation required.

Cards show the status badge, county, going count, date/time, location and cost.

---

## 7. Safety tab

Manages the resources shown on the member **Support** page — including crisis
helplines.

- **New resource** — title, category (Crisis / Wellness / Family / Business / Legal /
  Other), an optional contact or phone number, body text, and an **emergency** checkbox.
- **Edit / Delete** — as expected.

Tick **"This is an emergency / crisis resource"** for anything members must reach
instantly; crisis resources are highlighted with a red badge. Keep the top-priority
numbers (Emergency 999/112, Kenya Red Cross 1199, Befrienders Kenya +254 722 178 177)
accurate and current.

---

## 8. Content tab

Browse posts with status chips `visible · hidden · removed · all` and a search box
(content or author). Buttons per post:

| Button | Result |
|--------|--------|
| **Hide** | Post disappears from the feed but is kept (`hidden`). |
| **Remove** | Post is taken down (`removed`). |
| **Restore** | Returns a `hidden`/`removed` post to `visible`. |

Hiding is reversible and the usual first step; removal is for clear breaches.

---

## 9. Announce tab

Writes an announcement, then **Post & notify everyone**: it appears in the main feed
as an official update **and** sends an in-app notification to every active member.

- Limit: **2,000 characters**.
- Use sparingly — it notifies the whole community.

---

## 10. Related reading

- [Community rules](COMMUNITY-GUIDELINES.md) — what members agreed to.
- [README §7 — API reference](../README.md#7-api-reference) — the staff endpoints.
- [DEPLOY.md](../DEPLOY.md) — hosting, Turso, keeping the service awake.

# ROAD YOUTH — Backend

Express 5 + Sequelize 6 + PostgreSQL API for ROAD YOUTH, the app of МЗЗХ (Монголын автозамчин залуучуудын холбоо).
The admin panel (Next.js, `http://localhost:3260`) and the member app (Flutter) use this API.

## Setup

You need Node.js 20+ and PostgreSQL.

```bash
cd backend
npm install
cp .env.example .env     # then fill in DB_USER, DB_PASS, JWT_SECRET and ADMIN_PASSWORD
npm run db:create        # creates the DB_NAME database if it does not exist
npm run migrate          # creates / updates the tables
npm run seed             # local only: adds the demo data from the HTML prototype
npm run dev              # http://localhost:4200
```

Check it: `curl http://localhost:4200/api/health` → `{"ok":true}`.

After pulling new code, run `npm run migrate` before starting the server.

### Demo data (`npm run seed`)

- Superadmin `ADMIN_USERNAME` / `ADMIN_PASSWORD` from `.env`.
- Member **Б. Тэмүүлэн**: phone `99999999`, PIN `123456`, approved, member no. 1, GOLD.
- **Store review demo**: phone `99009900`, PIN `123456`, approved, GOLD (see `seed-store-demo` above).
- 9 activities from the prototype: 2 events, 2 courses, 4 workshops, 1 meeting. The prototype's dates have already passed, so the seed sets them relative to the day you run it (in Ulaanbaatar time). They keep the prototype's order and land 10–20 days ahead. The research conference is set 11 days in the past so the "Өнгөрсөн" filter has something to show. Mobile Legends is a team event (`teamSize` 5).
- 2 partners and 3 history entries.

The seed only adds rows that are missing. It never changes existing rows, and it refuses to run when `NODE_ENV=production`.

## Production

**Never run `npm run seed` on production.** It adds demo activities and local sample data.

1. Back up the database. `migrate` makes tables match the models. If a field is removed from a model, its column **and its data** are deleted.
2. `npm run migrate`
3. First deploy only: `npm run create-admin -- <username> <password> ["Name"]` adds the first superadmin (password 8–72 characters).
4. **App Store / Play Store demo login** (one approved member, optional on production):

```bash
npm run seed-store-demo
```

Default credentials (override with `STORE_DEMO_PHONE` / `STORE_DEMO_PIN` in `.env` before running):

| Field | Value |
|---|---|
| Утас (login) | `99009900` |
| PIN | `123456` |

Put the same text in App Store Connect / Play Console “demo account” fields. The script only **creates** the member if the phone is missing; it does not reset an existing PIN.

5. `npm start`

Uploaded images are saved in `backend/uploads/` and served at `/uploads/<file>`. Back that folder up as well.

Login and signup rate limits are kept in memory. They reset when the server restarts and are not shared between several server processes.

## Environment (.env)

| Name | Meaning | Default |
|---|---|---|
| `DB_NAME` `DB_USER` `DB_PASS` `DB_HOST` `DB_PORT` | PostgreSQL connection | `mra_youth` / `postgres` / empty / `localhost` / `5432` |
| `PORT` | API port | `4200` |
| `CORS_ORIGIN` | Web addresses allowed to call the API, comma-separated. Empty allows every origin. | `http://localhost:3260` |
| `JWT_SECRET` | Key that signs login tokens. **Required.** | none |
| `TRUST_PROXY` | Number of reverse proxies (nginx etc.) in front of the server, so the rate limits see the real client IP. Use `0` with no proxy. | `0` |
| `ADMIN_USERNAME` `ADMIN_PASSWORD` | Superadmin that `npm run seed` creates | `admin` / none |

## Tests

```bash
npm test
```

The tests always use the database **`mra_youth_test`**, whatever `DB_NAME` says. They create it if it is missing and drop and rebuild its tables on every run. They never touch `mra_youth`. They need the same `DB_USER` / `DB_PASS` as the app.

## General rules

- Every error is `{ "message": "..." }` in Mongolian.
- Every list returns `{ items, total, page, limit, pages }`. Query: `?page=` (default 1) and `?limit=` (default 20, max 100).
- Dates are `YYYY-MM-DD`. Time is `HH:MM`. "Today" and "now" are always the date and time in **Asia/Ulaanbaatar**, whatever the server's timezone is.
- Tokens: `Authorization: Bearer <token>`. **Member tokens are valid for 90 days** (members stay logged in on their phone), **admin tokens for 7 days**. Admin tokens and member tokens are different types. A member token is refused on admin routes and an admin token on member routes (401).
- A member's token stops working when the member's PIN changes (they change it themselves or an admin resets it) or when the member is deleted.
- `pinHash`, `passwordHash` and `tokenVersion` are never returned.
- 401 means "log in again". Wrong current PIN or password on a change returns 400, so the app does not log the user out.

### Objects

**Member**: `id, name, phone, role, company, city, memberNo (null until first approval), tier (basic|plus|gold), status (pending|approved|rejected), createdAt, updatedAt`

**Activity**: `id, code, kind (event|course|workshop|meeting), title, category, description, host, company, date, deadline (null = no separate deadline), time, days, place, capacity, topics [string], image, published, teamSize (null = individual, 2+ = team), createdAt, updatedAt`.
Responses also include the computed `usedSeats`, `freeSeats` and `registrationOpen` (the same rule that registration uses, see below).
`image` is either `""`, a preset banner key from the prototype (`mlbb`, `research`, `cad`, `tender`), or an uploaded file path `/uploads/<uuid>.jpg|png|webp`.
Mapping from the HTML prototype: `event.kind` → `category`, `teacher` / `engineer` → `host`.

**Registration**: `id, memberId, activityId, status (pending|approved|rejected), teamName, players [{ name, gameId }], adminNote, createdAt, updatedAt`

**Partner**: `id, name, kind, discount (0–100), description, published`

**History**: `id, year, title, text, sortOrder`

### Registration rules

- Only **approved** members can register (others get 403).
- The activity must be published (otherwise 404) and must not have started:
  - **With a `time`:** registration closes at that date and time. For example, an activity on 2026-12-20 at `18:00` accepts registrations until 17:59 and refuses them from 18:00.
  - **Without a `time`:** registration stays open until the end of the activity day.
- If a `deadline` is set, registration also closes when the deadline day ends. The deadline day itself counts as open until midnight, but never after the start time. If the deadline is the activity day and the activity has a time, registration closes at that time.
- A member can have one non-rejected registration per activity. After a rejection they may apply again.
- Pending and approved registrations hold seats. An individual takes 1 seat and a team takes `teamSize` seats. A registration is refused (409) if there are not enough seats left.
- Team activities need `teamName` and exactly `teamSize` players, the captain included. Each player needs a `name`. `gameId` is optional. A team name must be unique within the activity among non-rejected registrations, ignoring case. Individual activities refuse `teamName` and `players`.
- The activity row is locked while registering or approving, so two requests at once cannot overbook it or create duplicates. The database also has partial unique indexes for the same rules.
- Approving a previously rejected registration checks seats, duplicates and the team name again.
- A member can cancel (delete) their own registration until the activity starts: at its `time` if it has one, otherwise at the end of its day.

### Member numbers

The first approval gives the next number from the `counters` table (starting at 1). That row is locked inside the approval transaction. Numbers are never reused, even after a member is deleted. A member who is rejected and later approved again keeps their old number.

---

## Admin API — `/api/admin`

Everything except login needs an admin token.

### Auth

| Method | Path | Body | Result |
|---|---|---|---|
| POST | `/login` (also `/auth/login`) | `{ username, password }` | `{ token, admin }`. Limited to 10 failures per IP + username per 15 minutes (429). |
| GET | `/auth/me` | | the logged-in admin |
| PUT | `/me/password` | `{ currentPassword, newPassword }` (8–72) | `{ message, token }`. Other sessions are logged out. Use the new token. |

### Dashboard

| Method | Path | Result |
|---|---|---|
| GET | `/dashboard` | `{ totalMembers, pendingMembers, pendingRegistrations, publishedWorkshops, publishedCourses, newestPendingMembers [5 members], newestPendingRegistrations [5 registrations with member and activity] }` |

### Members

| Method | Path | Body / query | Result |
|---|---|---|---|
| GET | `/members` | `?q=` (name, phone, role, company, city, or member no.), `?status=`, `?tier=` | list of members (newest first) |
| GET | `/members/export` | same filters | CSV (UTF-8 with BOM, opens in Excel). The registration date is the Asia/Ulaanbaatar date. |
| GET | `/members/:id` | | member |
| PUT | `/members/:id` | any of `{ name, phone, role, company, city }` | member. Status, tier and number cannot be changed here. |
| POST | `/members/:id/approve` | | member with `memberNo`. 409 if already approved. |
| POST | `/members/:id/reject` | | member (keeps `memberNo`). 409 if already rejected. |
| POST | `/members/:id/reset-pin` | `{ pin }` (6 digits) | `{ message }`. The member is logged out everywhere. |
| PUT | `/members/:id/tier` | `{ tier }` (`basic`, `plus` or `gold`) | member |
| DELETE | `/members/:id` | | `{ message }`. Their registrations are deleted too. Their number is not reused. |

### Activities

| Method | Path | Body / query | Result |
|---|---|---|---|
| GET | `/activities` | `?kind=`, `?published=true\|false`, `?q=` (title, category, host, company, place) | list with seat counts (newest date first) |
| POST | `/activities` | `{ kind*, title*, date*, capacity*, category, description, host, company, deadline, time, days, place, topics, image, published, teamSize }` | 201 activity |
| GET | `/activities/:id` | | activity with seat counts |
| PUT | `/activities/:id` | any of the create fields | activity |
| PUT | `/activities/:id/published` | `{ published: true\|false }` | activity |
| DELETE | `/activities/:id` | | `{ message }`. **409** if it has any registrations. Hide it instead. |
| POST | `/activities/:id/image` | `multipart/form-data`, field `image` (JPG/PNG/WEBP, max 5 MB) | activity. The old uploaded file is deleted. |
| DELETE | `/activities/:id/image` | | activity with `image: ""` |

Field rules: `capacity` ≥ 1. `deadline` cannot be after `date`. `teamSize` is `null` or 2–100, and `capacity` cannot be smaller than it. `topics` is an array of strings or one string with one topic per line. `published` defaults to `true`. `deadline`, `days` and `teamSize` accept `null` to clear them.
On edit: `capacity` cannot drop below the seats already taken (409), and `teamSize` cannot change once the activity has registrations (409).

### Registrations

| Method | Path | Body / query | Result |
|---|---|---|---|
| GET | `/registrations` | `?kind=`, `?activityId=`, `?status=`, `?q=` (member name, phone, team name, activity title) | list, each with `member { id, name, phone, memberNo, tier, status }` and `activity { id, kind, title, date, teamSize }` |
| GET | `/registrations/export` | same filters | CSV including team name and players (`name (gameId); ...`). The date is the Asia/Ulaanbaatar date. |
| GET | `/registrations/:id` | | registration with member and activity |
| POST | `/registrations/:id/approve` | `{ adminNote? }` | registration. A rejected registration is checked again for seats and duplicates (409). |
| POST | `/registrations/:id/reject` | `{ adminNote? }` | registration |
| DELETE | `/registrations/:id` | | `{ message }` |

### Partners and history

| Method | Path | Body |
|---|---|---|
| GET | `/partners` | `?q=` |
| POST | `/partners` | `{ name*, kind, discount (0–100), description, published }` |
| GET / PUT / DELETE | `/partners/:id` | |
| GET | `/history` | `?q=` (sorted by `sortOrder`, then `year`) |
| POST | `/history` | `{ year*, title*, text, sortOrder }` |
| GET / PUT / DELETE | `/history/:id` | |

### Admins (superadmin only, others get 403)

| Method | Path | Body |
|---|---|---|
| GET | `/admins` | `?q=` |
| POST | `/admins` | `{ name*, username*, password*, role (superadmin\|staff), active }` |
| GET | `/admins/:id` | |
| PUT | `/admins/:id` | any of the fields above. You cannot demote, disable or delete yourself. A password change or disabling an admin logs them out. |
| DELETE | `/admins/:id` | |

---

## App API — `/api/app`

### Public (no token)

| Method | Path | Query | Result |
|---|---|---|---|
| GET | `/activities` | `?kind=`, `?category=` (exact), `?when=upcoming\|past` (by `date`) | published activities with `usedSeats`, `freeSeats` and `registrationOpen`. An activity stays under `upcoming` until its day ends, even after its start time, when `registrationOpen` is already `false`. Upcoming are sorted by soonest date, past by most recent. |
| GET | `/activities/:id` | | published activity with seat counts. **With a member token** it also includes `myRegistration`: that member's most recent registration for it (any status, including `adminNote`) or `null`. |
| GET | `/partners` | | published partners |
| GET | `/history` | | history entries |

### Auth

| Method | Path | Body | Result |
|---|---|---|---|
| POST | `/auth/signup` | `{ name (3–60), phone (8 digits), role (1–70), city (1–60), company? (≤80), pin (6 digits) }` | 201 `{ token, member }`. The member is `pending`, `basic`, with no number. `status`, `tier` and `memberNo` in the body are ignored. 409 if the phone is taken. Per IP and hour: at most 100 successful signups and, counted separately, 100 failed attempts (429). The limits are high because many people can share one Wi-Fi or mobile IP. |
| POST | `/auth/login` | `{ phone, pin }` | `{ token, member }`. Pending and rejected members can log in and see their status. Failures are limited to 10 per IP + phone per 15 minutes **and** 30 per phone per hour across all IPs (429). Successful logins do not count. |

There is no "forgot PIN" by SMS. An admin sets a new PIN (`POST /api/admin/members/:id/reset-pin`).

### Member token

| Method | Path | Body | Result |
|---|---|---|---|
| GET | `/me` | | member |
| PUT | `/me` | any of `{ name, role, company, city }` | member |
| PUT | `/me/pin` | `{ currentPin, newPin }` | `{ message, token }`. Other sessions are logged out. Use the new token. |
| DELETE | `/me` | `{ pin }` | `{ message }`. Deletes the account and its registrations. |
| GET | `/registrations` | | own registrations, each with `activity { id, kind, title, category, date, time, place, image, teamSize }` and `adminNote` |
| POST | `/registrations` | `{ activityId, teamName?, players? [{ name, gameId? }] }` | 201 registration (`pending`). 403 if not approved, 404 if not found or not published, 409 if closed, a duplicate, a taken team name or not enough seats, 400 for wrong team fields. |
| DELETE | `/registrations/:id` | | `{ message }`. 409 once the activity has started (its `time`, or the end of its day if it has no time). |

### Approved members only

| Method | Path | Query | Result |
|---|---|---|---|
| GET | `/members` | `?tier=` | approved members, by member number: `{ id, name, role, company, memberNo, tier }` only. **The phone is never included.** Others get 403. |

### Other

| Method | Path | Result |
|---|---|---|
| GET | `/api/health` | `{ ok: true }` |
| GET | `/uploads/<file>` | uploaded images |

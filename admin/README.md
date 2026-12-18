# ROAD YOUTH — Admin

The admin panel for ROAD YOUTH (МЗЗХ). Next.js 16 (App Router) + TypeScript. It talks to the API in [`../backend`](../backend/README.md). All text is in Mongolian.

## Setup

You need Node.js 20+ and the backend running on port 4200 (see `../backend/README.md`).

```bash
cd admin
npm install
cp .env.example .env.local   # NEXT_PUBLIC_API_URL=http://localhost:4200
npm run dev                  # http://localhost:3260
```

Log in with an admin account. Locally, `npm run seed` in the backend creates `ADMIN_USERNAME` / `ADMIN_PASSWORD` from `backend/.env`.

Production: `npm run build`, then `npm start` (also port 3260). `NEXT_PUBLIC_API_URL` is built into the JavaScript, so set it **before** `npm run build`. The backend's `CORS_ORIGIN` must include the admin's address.

**Privacy policy (App Store / Play Store):** public static page at `/privacy` (`src/app/privacy/page.tsx`). After deploy, use `https://<your-admin-host>/privacy` as the privacy policy URL in store listings.

| Command | What it does |
|---|---|
| `npm run dev` | Development server on port 3260 |
| `npm run build` / `npm start` | Production build / server on port 3260 |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript check |
| `npm run test:e2e` | Playwright tests in a real browser (see below) |
| `npm run screenshots` | Saves every page at desktop and phone size into `screenshots/` (not in git) |

## How it works

- Every page loads its data in the browser with the admin's token. The token is kept in `localStorage`. A 401 from the API logs the admin out and sends them to `/login`, which explains that the session ended and returns them to the page they were on after logging in.
- Changing the password returns a new token from the API. The admin saves it and stays logged in, while other sessions are logged out.
- Lists use the API's paging, search and filters. Search, filters and page number live in the URL, so reload, back and shared links keep them.
- Activity dates (`date`, `deadline`) are plain calendar dates and are shown as they are. Timestamps (`createdAt`) are shown in **Asia/Ulaanbaatar** time, whatever the computer's timezone is.
- CSV exports need the token, so the admin fetches the file and saves it (`gishuud-YYYY-MM-DD.csv`, `burtgel-YYYY-MM-DD.csv`).
- Icons come from one set, [lucide](https://lucide.dev). The logo and the four preset banners (`mlbb`, `research`, `cad`, `tender`) were taken from the HTML prototypes into `public/`.

## Pages

| Path | Page |
|---|---|
| `/login` | Login |
| `/dashboard` | Хянах самбар: 4 stats, newest pending members and registrations, quick actions |
| `/workshops` `/events` `/courses` `/meetings` | One shared list and form for the four activity kinds, with each kind's fields from the HTML. Events also have a deadline, a team size and an image; courses have an image. |
| `/members` | Гишүүд: approve, reject, card tier, edit, PIN reset, delete, CSV |
| `/registrations` | Бүртгэлүүд: filters by kind, activity and status; approve, reject with an optional note, details with team and players, delete, CSV |
| `/partners` | Discount |
| `/history` | МЗЗХ түүх |
| `/admins` | Админууд (superadmin only; hidden from staff) |

Query parameters: `q`, `page`, and per page `status`, `tier`, `kind`, `activityId`, `published`. `?new=1` on an activity page opens the create form; the dashboard's quick actions use it.

## E2E tests

```bash
npx playwright install chromium   # once
npm run test:e2e
```

The tests never use `mra_youth`. Playwright starts:

- the real backend on **port 4201** with the database **`mra_youth_e2e`**, which it creates, empties and seeds on every run (`e2e/start-backend.cjs`). The starter refuses any other database name. Uploads go to a separate temporary folder.
- a production build of the admin in `.next-e2e/` on **port 3261**, pointed at port 4201.

The E2E admin accounts get fresh random passwords on every run. They are never printed or saved. The backend's `DB_USER` / `DB_PASS` come from `backend/.env`.

The browser runs in the New York timezone on purpose, to prove that times are still shown in Ulaanbaatar time.

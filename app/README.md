# ROAD YOUTH — App

The member app of МЗЗХ (Монголын автозамчин залуучуудын холбоо). Flutter, for **Android and iOS**. Web is built only for local testing and screenshots. All text is in Mongolian.

It talks to the API in [`../backend`](../backend/README.md) (`/api/app`). The design and texts come from `reference/ROAD_YOUTH_App.html`; where the HTML and the API differ, the API wins.

Package id: `mn.mzzh.roadyouth`. Packages: `material_ui` (Flutter's Material, now a separate package), `http`, `flutter_secure_storage`.

## Setup

You need Flutter 3.50+ (`C:\src\flutter\bin\flutter` on the dev machine, not on PATH) and the backend running (see `../backend/README.md`).

```bash
cd app
flutter pub get
flutter run                                # default API: https://youthapi.teensclub.mn (see lib/config.dart)
flutter run -d chrome --web-port 3280      # web, for local testing only
```

**iOS on iCloud Desktop:** If `flutter run` fails with Xcode exit code **255** (`resource fork … not allowed`), the repo is on iCloud-synced Desktop and codesign breaks. Use a local copy or the helper:

```bash
./scripts/run_ios.sh -d "iPhone 16 Pro"
```

(or move the repo under `~/Developer/` and open it from there).

The backend's `CORS_ORIGIN` must include `http://localhost:3280` for the web build (`.env.example` has it). Phones and emulators do not use CORS.

### API address

The address is set at build time with `--dart-define=API_URL=...`:

```bash
flutter run --dart-define=API_URL=http://192.168.1.20:4200        # a real phone on the same Wi-Fi
flutter build apk --release --dart-define=API_URL=https://<your API>
flutter build ipa --release --dart-define=API_URL=https://<your API>
```

- Without `API_URL`, builds use **`https://youthapi.teensclub.mn`**.
- Override for a local backend: `--dart-define=API_URL=http://localhost:4200` (Android emulator: `http://10.0.2.2:4200`).
- Android allows plain `http` only in debug builds (`android/app/src/debug/AndroidManifest.xml`). Release builds need `https`. iOS allows plain `http` only to local addresses (simulator → `localhost`).

### App Store / Play Store review login

The app uses **8-digit phone + 6-digit PIN** (not username/password). On the production API, run once:

`npm run seed-store-demo` in [`../backend`](../backend/README.md).

| | |
|---|---|
| Утас | `99009900` |
| PIN | `123456` |

Enter these in App Store Connect and Google Play “demo account” notes.

## How it works

- **Tabs:** Нүүр, Сургалт, Арга хэмжээ, Практик, Миний. Each tab has its own navigation stack, so detail pages keep the bottom bar. The Android back button closes the open page, then returns to Нүүр, then leaves the app. Tapping the active tab returns to its first page.
- **Guests** can browse everything public. Registering for an activity opens the login page and, after logging in or signing up, returns to the same activity.
- **Start:** the app reads only the saved token before it opens, so a slow connection never holds it on the splash screen. `/me` loads in the background; until it answers, the Миний tab shows its loading state, or an error with a retry button.
- **Token:** kept in secure storage (Keychain / Android Keystore). Member tokens are valid for 90 days. A 401 logs the member out with a message ("Нэвтрэлтийн хугацаа дууссан"). Changing the PIN returns a new token, which the app saves; other devices are logged out. A `/me` answer that arrives after the token changed (logout, another member logged in, PIN change) is ignored, and a 401 for the old token while the PIN change is running does not log this device out. When the app comes back to the front, it reloads `/me` and the open page, so an approval or a new card tier shows up without logging in again.
- **Pending and rejected members** can log in and see their status. They cannot register; the activity page explains why. The members list is for approved members only.
- **Registration:** the detail page shows seats, `registrationOpen` from the API (open or closed), the member's own registration and its status. Team activities (`teamSize`) open a form with the team name and exactly `teamSize` players; player 1 is the captain and is always the member (the admin labels the first player "Ахлагч"). `adminNote` is shown only for a rejected registration, and a rejected member of an activity may apply again. Cancelling asks first.
- **Discounts:** each partner shows its own discount. Approved PLUS and GOLD members open their digital member card for a partner and show it at the till (name, member no., tier, partner, discount and today's date). Others see what they need (log in, wait for approval, or a PLUS/GOLD card). There are no codes.
- **Forgot PIN:** the app explains that the МЗЗХ admin sets a new PIN. There is no SMS reset.
- **Lists** load every page from the API (100 per request), not only the first 20. Every list has pull to refresh and loading, empty, error and no-internet states with a retry button. Forms keep their contents after an error, show the API's message, and block double taps.
- **Dates** (`date`, `deadline`) are calendar dates and are shown as they are, in Mongolian ("2026 оны 12-р сарын 20"). They are never shifted by the phone's timezone. "Today" (for the till card and for showing the cancel button) is the Ulaanbaatar date.
- **Images:** an activity's `image` is `""` (coloured banner), a preset (`mlbb`, `research`, `cad`, `tender` from `admin/public/presets`, bundled as assets) or an uploaded `/uploads/...` file loaded from the API.
- **Font:** Noto Sans (bundled, SIL OFL) has every Mongolian letter, Ө and Ү included. Layouts work from 360 px wide and with large system text.

## Code

| Path | What |
|---|---|
| `lib/config.dart` | API address from `API_URL` and the debug defaults |
| `lib/api.dart` | The only HTTP client: token, errors, 401, loading every page |
| `lib/models.dart`, `lib/dates.dart`, `lib/labels.dart` | API objects, Mongolian dates, labels |
| `lib/state.dart` | Logged-in member, tabs, reload signals (login/logout, app resumed) |
| `lib/theme.dart`, `lib/widgets/` | Colours from the HTML, shared widgets, cards, member card |
| `lib/screens/` | Shell (tabs), home, lists, activity detail and team form, login/signup, profile, discounts, history, members |

## Tests

```bash
flutter analyze
flutter test                      # unit and widget tests (fake API)
node test_e2e/run.cjs             # end-to-end against the real backend
```

**End-to-end** (`test_e2e/`): `run.cjs` starts the real backend on **port 4202** with its own database **`mra_youth_app_e2e`** and its own upload folder in the system temp folder. The starter (`start-backend.cjs`) refuses any other database, and the tests refuse any address other than `localhost:4202`. They never touch `mra_youth`. The database is emptied and seeded on every run (the prototype's activities, partners and history, plus 22 extra workshops to check paging). A throwaway E2E admin gets a random password on every run, passed through the environment only. The backend's `DB_USER` / `DB_PASS` come from `backend/.env`.

The E2E tests cover: guest browsing and paging, signup → pending → approved on resume, login errors and the 429 limit, individual and team registration, full and closed activities (and the API refusal when the last seat goes meanwhile), cancel, reapplying after a rejection, an expired token, PIN change, account deletion, discounts by tier and the members list.

`node test_e2e/run.cjs serve` only starts that backend, for running the app by hand against it.

### Screenshots

```bash
flutter build web --dart-define=API_URL=http://localhost:4202
node test_e2e/run.cjs shots
```

Takes every screen at 360×800 and 412×915 in Chromium into `screenshots/` (not in git). It uses the Playwright that `../admin` installs (`cd ../admin && npm install && npx playwright install chromium`).

## Not in this app

- No phone frame, fake status bar, demo login, demo texts or JSON sync page from the prototype.
- Push notifications are not built: an approval shows up when the app is opened or comes back to the front.

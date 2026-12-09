# Sadr Reporting Suite

Project reporting and Persian (Jalali) calendar system: an Express + Prisma API,
a React web client and a Flutter client for web, Android, iOS and Windows.

All three clients share one API, one permission model and one look. Dates are
presented in the Jalali calendar in the UI, while the API always exchanges
Gregorian ISO dates — conversion happens only at the edges.

## Screenshots

The Flutter client running against the seeded demo data (captured from the web
build; Android, iOS and Windows render the same screens).

| Sign in | Dashboard |
| --- | --- |
| <img src="docs/screenshots/login.png" width="480" alt="Sign-in screen with the demo accounts"> | <img src="docs/screenshots/dashboard.png" width="480" alt="Dashboard with project, task and report statistics"> |

| Projects | Tasks |
| --- | --- |
| <img src="docs/screenshots/projects.png" width="480" alt="Project list with search, status filter and progress"> | <img src="docs/screenshots/tasks.png" width="480" alt="Tasks grouped by status with assignees and progress"> |

| Daily reports | Jalali calendar |
| --- | --- |
| <img src="docs/screenshots/reports.png" width="480" alt="Daily reports with visibility, project tags and attachments"> | <img src="docs/screenshots/calendar.png" width="480" alt="Jalali month grid with holidays, events and milestones"> |

| Users | Profile |
| --- | --- |
| <img src="docs/screenshots/users.png" width="480" alt="User list with roles and activation controls"> | <img src="docs/screenshots/profile.png" width="480" alt="Profile with personal and organisational information"> |

## Requirements

- Node.js 20+ with npm (npm workspaces are used for `server` and `web`)
- Flutter 3.24 / Dart 3.5 (only for `mobile`)
- Nothing else: the database is SQLite and ships with the project

## Quick start

```bash
npm install                                   # installs server + web workspaces
cp server/.env.example server/.env            # then edit the secrets
npm run setup                                 # prisma db push + seed demo data
npm run dev                                   # API on :4000, web on :5173
```

Open <http://localhost:5173>. The Vite dev server proxies `/api` and `/uploads`
to the API, so no CORS setup is needed in development.

## Demo accounts

Created by `npm run db:seed`.

| Username | Password         | Role    |
| -------- | ---------------- | ------- |
| `admin`  | `Admin@123456`   | ADMIN   |
| `manager`| `Manager@123456` | MANAGER |
| `sara`   | `Staff@123456`   | CLIENT  |
| `reza`   | `Staff@123456`   | CLIENT  |
| `client` | `Client@123456`  | CLIENT  |

Seeding is safe to re-run: users are upserted by email, and the demo project
(`PRJ-1404`) is skipped when it already exists.

## Scripts

Run from the repository root.

| Command | Description |
| --- | --- |
| `npm run dev` | API and web dev servers together |
| `npm run dev:server` / `npm run dev:web` | One side only (`tsx watch` / Vite) |
| `npm run build` | Compile the API to `server/dist` and the web app to `web/dist` |
| `npm start` | Serve the built API; also serves `web/dist` if present |
| `npm run setup` | `db:push` + `db:seed` |
| `npm run db:push` | Apply the Prisma schema to the SQLite file |
| `npm run db:seed` | Insert the demo users, projects and data |
| `npm run db:studio` | Open Prisma Studio against the local database |

`npm run build && npm start` is enough to serve everything — API, uploads and
the built web app — from a single port (`4000` by default).

## Mobile client (Flutter)

The API must be running first.

```bash
cd mobile
flutter pub get
flutter run -d chrome --web-port=5173   # web; 5173 is in CORS_ORIGINS by default
flutter run -d emulator-5554            # Android emulator
flutter run -d windows                  # desktop
```

The API base URL defaults to `http://localhost:4000`, and to
`http://10.0.2.2:4000` on the Android emulator. Point it elsewhere with:

```bash
flutter run --dart-define=API_BASE_URL=http://192.168.1.20:4000
```

Release builds:

```bash
flutter build web --release
flutter build apk --release
flutter build windows --release
```

For a browser build served from somewhere other than `localhost:5173`, add that
origin to `CORS_ORIGINS` in `server/.env` (or set it to `*`). Cleartext HTTP is
enabled for development on Android and iOS. See `mobile/README.md` for the
feature list and the client-side checks.

## Project layout

```
server/          Express API, Prisma schema and seed, uploads
  src/modules/   auth, users, projects, tasks, reports, calendar, dashboard
  prisma/        schema.prisma, seed.ts, dev.db (git-ignored)
web/             React 18 + Vite + TypeScript client (RTL, Jalali dates)
mobile/          Flutter client (android, ios, web, windows)
  lib/core/      api_client, models, jalali conversion, session, theme
  lib/pages/     one file per screen
```

## API

Every response is `{ success, data }` or `{ success, error: { code, message } }`.
Authentication is a bearer access token plus a rotating refresh token.

| Group | Base path |
| --- | --- |
| Auth | `/api/auth` — login, refresh, logout, me |
| Users | `/api/users` — list, create, update, role, password, delete |
| Projects | `/api/projects` — CRUD, members, project tasks |
| Tasks | `/api/tasks` — CRUD and checklist steps |
| Reports | `/api/reports` — daily reports and attachments |
| Calendar | `/api/calendar` — month view, holidays, sync, events |
| Dashboard | `/api/dashboard` |

`GET /api` lists every endpoint, and `GET /api/health` checks the database
connection.

Uploaded files are served from `/uploads` and stored under `server/uploads`.

## Configuration

All settings live in `server/.env` (see `server/.env.example`).

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4000` | API port |
| `DATABASE_URL` | `file:./dev.db` | SQLite file, relative to `server/prisma` |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | dev values | **Change in production** |
| `ACCESS_TOKEN_TTL` | `8h` | Access token lifetime |
| `REFRESH_TOKEN_TTL_DAYS` | `30` | Refresh token lifetime |
| `ALLOW_SELF_REGISTRATION` | `false` | Allow public sign-up |
| `UPLOAD_DIR` / `MAX_UPLOAD_MB` | `uploads` / `50` | Attachment storage and size cap |
| `PUBLIC_BASE_URL` | `http://localhost:4000` | Origin used to build file URLs |
| `HOLIDAY_API_BASE` | `https://holidayapi.ir` | Holiday source for calendar sync |
| `CALENDAR_SYNC_TTL_HOURS` | `24` | How long synced months stay fresh |
| `CORS_ORIGINS` | `http://localhost:5173` | Comma-separated allowed origins (`*` allows any) |

## Checks

```bash
npm run build -w server && npm run build -w web    # typecheck both
cd mobile && flutter analyze && flutter test test/jalali_test.dart
```

The Flutter integration test needs a running API:

```bash
cd mobile && flutter test test/api_smoke_test.dart --dart-define=API_BASE_URL=http://localhost:4000
```

## Notes

- The database is a single SQLite file (`server/prisma/dev.db`) and is
  git-ignored along with `server/uploads`; use `npm run setup` on a fresh clone.
- Roles are stored as strings because SQLite has no enums; the API validates
  them with zod.
- Report attachments accept images, video and documents; visibility is
  `PRIVATE` or `SHARED`, and anything attached to a project or task is shared.

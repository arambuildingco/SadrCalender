# Sadr Mobile (Flutter)

Flutter client for the Sadr project-reporting API in `../server`. It mirrors the
web app: Persian RTL UI, Jalali dates, the same permissions and the same API
payloads (only the presentation is Jalali; the API receives Gregorian ISO days).

## Features

- Sign in with username/email, persisted session with automatic token refresh.
- Dashboard: project/task/report stats, team reports, weekly hours chart,
  my tasks, upcoming deadlines, project status breakdown.
- Projects: search/filter, create/edit/delete, detail with tasks, info and team;
  add/remove members.
- Tasks: filters and grouping by status, detail with description editing,
  progress slider, status, checklist steps (add/toggle/delete).
- Daily reports: search/type/project filters, create/edit, visibility, project
  and task links, file attachments (image/video/document), image preview and
  external open for other files.
- Jalali calendar: month grid with holidays, organisation/project events and
  project/task milestones; event create/edit/delete; report for the selected
  day straight from the calendar; online holiday sync.
- Users (admin/manager): search, role change, activate/deactivate, create user.
- Profile: personal information, Jalali birth date, organisational info,
  password change.

## Running

The API must be running (from the repository root: `npm run dev:server`, port 4000).

```bash
cd mobile
flutter pub get
flutter run -d chrome          # or an Android/iOS device
```

The server address defaults to `http://localhost:4000` and
`http://10.0.2.2:4000` on the Android emulator. Override it with:

```bash
flutter run --dart-define=API_BASE_URL=http://192.168.1.20:4000
```

Cleartext HTTP is enabled for development on Android/iOS. For a browser build,
the API's `CORS_ORIGINS` must include the page origin (the server default only
allows `http://localhost:5173`), e.g. run `flutter run -d chrome --web-port=5173`.

Demo accounts: `admin / Admin@123456`, `manager / Manager@123456`,
`sara / Staff@123456`, `client / Client@123456`.

## Checks

```bash
flutter analyze
flutter test test/jalali_test.dart
# integration (needs the API running):
flutter test test/api_smoke_test.dart --dart-define=API_BASE_URL=http://localhost:4000
flutter build web --release
```

## Notes

- Vazirmatn (SIL OFL 1.1, `assets/fonts/`) is bundled and set as the app font
  in `lib/core/theme.dart`, so Persian text renders on every target without
  depending on system or web fonts.
- Packages were resolved through the Flutter China mirror in this environment
  (`PUB_HOSTED_URL=https://pub.flutter-io.cn`) because pub.dev was blocked.
- Jalali conversion is a Dart port of `jalaali-js` (the library used by the web
  client) in `lib/core/jalali.dart`; `test/jalali_test.dart` pins known dates.

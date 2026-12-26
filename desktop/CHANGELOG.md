# Desktop changelog

## v0.2.5
- Fixed: the Settings, About and Setup windows opened blank in v0.2.3 and v0.2.4. A hardening option
  (`grantFileProtocolExtraPrivileges` off) stopped the app reading its own bundled pages. It is back to the default; all
  other hardening stays (sandbox, context isolation, strict CSP, fuses, IPC sender checks).
- New: an automated test builds the packaged app and checks that those windows render and their scripts run.
- If you are on 0.2.3 or 0.2.4 the in-app update button is unreachable (that is the bug). Install v0.2.5 once by hand.

## v0.2.4
- Renamed to "Riddle Fiddle". The app keeps its existing data folder, so you stay logged in.

## v0.2.3
- Security hardening (Electron 45, sandbox, strict CSP, permission denial, IPC sender checks, https-only external links,
  fuses, isolated session, "Sign out and clear app data").
- Accounts support on the website side. Supersedes v0.2.1.

## v0.2.1
- App icon, guided Windows installer, first-run setup.

## v0.2.0
- In-app updates, Settings and About windows, native menu.

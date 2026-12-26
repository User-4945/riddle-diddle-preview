# Changelog

> Desktop app changes are now tracked on the `desktop-releases` branch (`desktop/CHANGELOG.md`). Entries below that
> mention the desktop app are history.

## v0.2.5 (desktop)
- Fixed: the Settings, About and Setup windows opened blank in v0.2.3 and v0.2.4. A hardening option
  (`grantFileProtocolExtraPrivileges` off) stopped the app reading its own bundled pages. It is back to the default; all
  other hardening stays (sandbox, context isolation, strict CSP, fuses, IPC sender checks).
- New: an automated test builds the packaged app and checks that those windows render and their scripts run.
- If you are on 0.2.3 or 0.2.4 the in-app update button is unreachable (that is the bug). Install v0.2.5 from the releases page once.

## Website update (no desktop release needed)
- When a guess is only a spelling away from the answer (for example "castle" for "cattle"), the daily challenge now asks
  "Which word did you mean?" with both words as buttons. Picking the exact answer counts; picking the typed word does not.
  Answers inside a short sentence are still accepted directly.

## v0.2.4 (early access)
- Renamed to "Riddle Fiddle" (and "Riddle Fiddle Classic" for the simpler site). Web addresses, repository names and the
  installer ID are unchanged so links and in-app updates keep working. The desktop app keeps its existing data folder,
  so you stay logged in.
- The leaderboard is for signed-in members only. Guests can still play and solve the daily riddle, with a prompt to log
  in or sign up. The database enforces it: only a member can add a score, only under their own id, once per day.
- The leaderboard now shows total points per member and days solved.
- Answers are matched more forgivingly: ignores case, punctuation and "a/an/the", accepts small typos (1 edit for
  5-7 letter answers, 2 for longer), and accepts the answer inside a short sentence. Short answers must still be exact.
- Upgrade: apply `supabase/migrations/20261226130000_members_only_leaderboard.sql`.

## v0.2.3 (early access)

This release also supersedes v0.2.1 (installer wizard, icon, first-run setup), which was published earlier today.
v0.2.2 was skipped so the desktop app, website and database changes share one version.

### Accounts and sync
- Email/password accounts with Supabase Auth: sign up, log in, log out, email verification, password reset.
- Progress (solved days, points, streaks) is stored per user in `user_progress` and syncs across devices.
  Merges are a union, so one device can never overwrite another device's solved days.
- Guest play is unchanged. Guest progress on a device is added to the account the first time you log in, and stays
  on the device if you log out.
- New Account page (Profile, Progress and, for admins, Admin tabs). The old `login.html` redirects to it.

### Security
- Admins are now stored in an `admins` table and checked by the database function `is_admin()`.
  The hard-coded email lists in RLS policies, `moderate.html` and `api/import-riddles.js` are gone.
  The two existing admin accounts are seeded into `admins` by the migration.
- Row Level Security on all user-owned tables; `scores.user_id` links member scores to accounts and cannot be forged.
- The import API asks the database whether the caller is an admin, and inserts with the caller's own token, so RLS
  is enforced twice. No service-role key is used or needed anywhere.
- Security headers and a Content-Security-Policy for the website (`vercel.json`).
- Desktop: Electron 45, sandbox, context isolation, strict CSP on app windows, permission requests denied,
  IPC accepted only from bundled pages, https-only external links, dev tools off in release builds, Electron fuses
  flipped, isolated persistent session partition, "Sign out and clear app data" menu item.

### Desktop app
- App icon, guided Windows installer (choose folder and shortcuts), first-run setup, Settings and About windows,
  in-app updates (see `desktop/README.md`).

### Upgrade notes
1. Apply `supabase/migrations/20261226000000_accounts.sql` to the Supabase project (it is re-runnable).
2. In Supabase Auth settings: turn on Confirm email, set Site URL to the website, add
   `https://riddle-diddle-preview.vercel.app/account.html` to Redirect URLs, enable leaked password protection,
   and set a minimum password length of 8 or more.
3. Merge and let Vercel deploy, then run the "Build desktop app" workflow to publish the prerelease.

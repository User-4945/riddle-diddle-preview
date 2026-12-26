# 🧠 Riddle Fiddle

A small static website for solving riddles. Pick a difficulty, type your answer, and build a streak as you get them right.

## Features

- Random riddles from a local `riddles.json` file, filterable by difficulty
- Answer checking that ignores case, punctuation and a leading "a", "an" or "the"
- A streak counter that unlocks badges at 3, 5 and 10 correct answers
- Optional riddles from the [API Ninjas](https://api-ninjas.com) riddles endpoint
- Light and dark theme, remembered between visits

## Running it locally

The page loads `riddles.json` with `fetch`, which browsers block when you open the HTML file directly. Serve the folder instead:

```bash
# from the project folder
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Adding riddles

Add an object to `riddles.json`:

```json
{
  "question": "What has keys but can't open locks?",
  "answer": "keyboard",
  "difficulty": "easy",
  "category": "logic",
  "source": "Local"
}
```

`difficulty` should be `easy`, `medium` or `hard`.

## API key

The "Load API Ninjas riddle" button needs your own API key. Put it in `API_NINJAS_KEY` in `script.js` on your own machine. Don't commit it, because anything in front-end code is visible to anyone who visits the site.

## Credits

Created by FUN Studios.

## Updates
The app uses `electron-updater` against GitHub prereleases. Settings > Updates (also the About window and the
File menu) can check for a new version, download it, then run the installer and restart. On macOS the builds are
unsigned, so "Update now" opens the releases page instead.

To publish a new version: bump `version` in `package.json`, merge, then run the "Build desktop app" workflow.
It creates a prerelease named `v<version>` containing the installers.


## Accounts (v0.2.3)
Optional email/password accounts (Supabase Auth) sync your progress between devices. Guests can still play.
Admin access comes from the `admins` table and is enforced by the database (`is_admin()` + RLS), not by the page.

Setup for a new Supabase project: apply `supabase/migrations/*.sql`, then see the upgrade notes in
[CHANGELOG.md](CHANGELOG.md). Only the public anon key is used in the browser. Never put the service-role key in this repo.

### Tests
    node --test progress.test.mjs        # progress/streak logic
    cd supabase/tests && npm install && npm test   # runs the migration on an in-memory Postgres and checks RLS, admin and sync

### Security notes
- Row Level Security protects `user_progress`, `admins`, `scores` and `riddles`.
- Points are computed by the client, like the leaderboard, so a determined user could cheat their own score.
  Server-side answer checking would need answers hidden from the client; that is future work.
- Security headers live in `vercel.json`.

## Desktop app
The desktop app and its build pipeline now live on the [`desktop-releases`](../../tree/desktop-releases) branch. Releases
are still published in this repository's Releases, so installed apps keep updating.

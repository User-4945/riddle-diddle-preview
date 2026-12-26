# 🧠 Riddle Diddle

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

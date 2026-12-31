# Hati

A private habit tracker for iPhone. Every day starts in black and white, and each habit you keep adds its colour to the wolf.

This is the version that installs from Safari (Share, Add to Home Screen) and then works offline. Everything you enter stays on your phone, in the browser's storage. This repository holds only the app, never any data.

## Changing the app

There is no build step here: these files are the app. After a change, run `node tools/test.mjs` (checks the calculations with made-up data) and `node tools/stamp.mjs`, then push. The second one gives `sw.js` a new version, and phones that have the app offer the update. GitHub Pages serves the `main` branch.

| File | What it does |
| --- | --- |
| `js/pwa.js` | Start, updates, and moving in the diary of the earlier Tracker app |
| `js/app.js` | Tabs, pages and messages |
| `js/today.js`, `js/habits.js`, `js/food.js`, `js/training.js`, `js/progress.js`, `js/internship.js`, `js/settings.js` | One file per screen |
| `js/model.js` | Every calculation: schedules, streaks, score, averages, body fat |
| `js/store.js` | Storage on the phone, backup and restore |
| `sw.js` | The offline copy |

Open-source parts and their licences are listed in `LICENSES.txt`.

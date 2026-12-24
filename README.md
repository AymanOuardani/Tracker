# Tracker

A personal tracker for weight, food, training, habits and streaks. It is a web app that installs on an iPhone from Safari (Share, Add to Home Screen) and then works offline.

- Everything you enter stays on your phone, in the browser's storage. This repository holds only the app, never any data.
- To move data in or out, use Settings: Import reads the Excel tracker or a backup, Back up saves everything to one file, Export to Excel writes a workbook.
- The app is served by GitHub Pages from the `main` branch.

## Changing the app

There is no build step: the files here are the app. After a change, run `node tools/test.mjs` (checks the calculations with made-up data) and `node tools/stamp.mjs`, then push. The second one gives `sw.js` a new version, and phones that have the app offer the update.

| File | What it does |
| --- | --- |
| `js/app.js` | Start, tabs, pages and messages |
| `js/today.js`, `js/food.js`, `js/training.js`, `js/streaks.js`, `js/progress.js`, `js/settings.js` | One file per screen |
| `js/model.js` | Every calculation: score, streaks, plan, averages, body fat |
| `js/store.js` | Storage on the phone, backup and restore |
| `js/xlsx.js` | Reads the Excel tracker, writes the Excel export |
| `js/defaults.js` | Starting habits, foods, workouts and targets |
| `sw.js` | The offline copy |

Open-source parts and their licences are listed in `LICENSES.txt`.

The design follows Apple's Human Interface Guidelines. It uses the iPhone's own system font, contains no Apple logos or icons, and is not made by or affiliated with Apple.

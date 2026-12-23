# Climbtracker

Climbtracker is a mobile-first progressive web app (PWA) for logging climbing sessions, working on projects and tracking your progress over time. It also covers the training around climbing: strength lifts, run times, daily calories and bodyweight.

It's plain HTML, CSS and JavaScript with no build step or backend. Your data stays on your device in the browser's `localStorage`, and you can back it up to a CSV file or to Google Drive. Add it to your home screen and it runs full-screen and works offline.

**Live app:** <https://woravnic.github.io/climbtracker_web/>

## Features

### Log
- Log boulder (V0–V17) and sport (5.5–5.15d) climbs from a scrollable grade wheel that remembers the grade you used last.
- Mark sport climbs as **Lead** or **Top Rope**.
- Record attempts with a press-and-hold stepper. A send on the first attempt is marked as a flash.
- Tag each climb with its gym, incline, hold types, key moves and free-text notes.
- Mark a gym as a **crag** to tag its climbs as outdoor.
- Climbs are grouped into sessions by day and gym. Each session card shows the climb count, the hardest grade, and any climbs you tried but didn't send that day.
- A summary banner shows your total climbs and hardest grade, plus today's count and hardest grade.
- Swipe a climb to the left to delete it. Tap it to edit.

### Projects
- Keep a list of unsent climbs, grouped by gym.
- Tap **+1 Attempt** to add an attempt to today's session. Tap ✓ to log the send.
- Attempts are tracked per day, so a project's history across sessions shows up in the log.
- Removing a project takes it off the list but keeps its attempts in your session history.

### Stats
- See totals, climbs per session, average attempts, hardest grade, flash grade (the hardest grade you've flashed at least 5 times) and flash rate.
- Charts:
  - Grade distribution.
  - Sends by month, stacked by grade, for V4+ and 5.10b+, with a count or percentage view.
  - Climbs by gym, incline, hold type and key move.
- Filter by time range (all time or the last month), sport style, indoor or outdoor, grade, gym, incline, hold type or key move. Active filters show as chips that you can tap to remove.

### Train
- Track **Bench Press**, **Squat** and **Weighted Pullup** by weight and reps. Each lift shows your heaviest weight, a progress chart and that weight as a percentage of your bodyweight.
- Track **Mile** and **5K** times against goals (sub-7:00 and sub-30:00), with a best time and a progress chart.

### Body
- Log calories in several entries a day, and add or remove entries on past days.
- Set a daily calorie goal and see your progress toward it.
- Log your daily bodyweight. See 7-day averages for weight and calories, and a 1-month weight trend (lbs per week, from a linear regression).
- Interactive 7-day and 1-month charts for calories and weight. Tap a point to see its value.

### Data and app
- **Google Drive backup and restore.** Saves to a single `Climbtracker_Backup.csv` file in your Drive. Restoring replaces the data on the device.
- **CSV export and import.** Import adds the file's data to what's already on the device. The `[CLIMBS]` / `[LOGS]` format is compatible with the Climbtracker Android app.
- **Installable PWA.** Includes a web manifest, app icons and an iOS home-screen setup. A service worker caches the app so it works offline.
- **Touch-friendly.** Swipe left or right to switch tabs.

## Running locally

The service worker needs the app to be served over HTTP rather than opened as a file. From the project folder, start any static file server, for example:

```sh
python -m http.server 8000
```

Then open <http://localhost:8000>.

When you change any cached file, bump the `CACHE` version in [sw.js](sw.js) so installed copies pick up the update. If you add a new asset, also add it to the `FILES` list there.

## Project structure

| Path | Contents |
| --- | --- |
| `index.html` | App shell: header, tab bar and modal container |
| `app.js` | All app logic: rendering, storage, charts, CSV and Google Drive sync |
| `styles.css` | Styles |
| `sw.js` | Service worker for offline caching |
| `manifest.webmanifest` | PWA manifest |
| `assets/`, `icons/` | Icons, logo and app icons |

## Data notes

- Everything is stored in the browser's `localStorage`. Clearing your browser or site data erases it, so back up regularly.
- Data isn't shared between browsers or devices. To move it, use Google Drive backup and restore, or export and import a CSV file.

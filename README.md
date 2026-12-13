# Hunter System

**Live app: https://ryd1m.github.io/Hunter-System/**

A personal daily-quest tracker: subjects and tasks, XP and ranks, streaks, bad habits, roadmaps, prayer times and reminders. It runs entirely in the browser with no server; data lives in the browser's `localStorage` and can sync between devices through a private GitHub Gist.

## Getting started

The app starts empty. Press **Use the starter setup** for a ready-made routine you can change, or make your own:

1. **Settings → Starter setup → Download as .json**
2. Edit the file in any text editor: subjects, daily tasks, roadmaps, bad habits, deadlines and goals.
3. **Upload my setup** and confirm what will be added.

Loading a setup only adds to what you have. XP and history are kept.

## Files

| Path | What it does |
|---|---|
| `index.html` | Page markup |
| `css/app.css` | All styles (older layers marked `v4`, `v10`–`v15` in comments) |
| `js/sync.js` | Phone ⇄ PC sync through a private GitHub Gist |
| `js/prayer.js` | Prayer time calculation, Prayers task updates, Today strip, settings |
| `js/reminders.js` | Notifications, close-day / untouched-subject nudges, calendar (.ics) export |
| `js/insights.js` | Stats → Patterns (weekdays, 4-week trend, streaks, slipping subjects) |
| `js/setup.js` | The built-in starter setup, its .json template and the loader |
| `js/app.js` | Core app: tasks, XP, ranks, history, stats, settings, roadmap, dreams |
| `js/fx.js`, `js/icons.js`, `js/intro.js` | Visual effects, emoji → line icons, boot screen |
| `js/pwa.js`, `sw.js`, `manifest.webmanifest` | Installable app + offline support |
| `icons/` | App icons |

Script order matters: `sync.js`, `prayer.js`, `reminders.js`, `insights.js` and `setup.js` load **before** `app.js`; they register start-up hooks in `window.HS_HOOKS`, which `app.js` runs at the end of `init()`.

## Run locally

Opening `index.html` directly works, but install, offline mode and location need a web address. From this folder:

```
python -m http.server 8000
```

then open http://localhost:8000.

## Publishing an update

Change the files, bump `VERSION` in `sw.js` (for example `hunter-v15.2.1`), then commit and push. Installed copies download the new version in the background and offer a **Reload**.

## Storage keys

- `hs:*`: app data. These are exported in backups and synced.
- `hsync:*`: sync token and state. Device-only, never exported.
- `hsr:*`: which reminders already fired today. Device-only.

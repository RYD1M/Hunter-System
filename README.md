# Hunter System

**Live app: https://ryd1m.github.io/Hunter-System/**

[![Hunter System](icons/social-preview.png)](https://ryd1m.github.io/Hunter-System/)

A to-do app that treats your day like a quest log. Finish tasks to earn XP, climb from E-Rank, and keep your streak alive. Skip one, and the System will have something to say about it.

- **Quests:** daily tasks, today-only tasks, tasks for chosen weekdays, and a queue for tomorrow. Edit, reorder or move them any time.
- **Progress:** XP, levels, ranks and streaks. Planned rest days never break a streak. Bad habits cost XP.
- **Stats:** weekly review, weekday patterns, a year heatmap, and a warning when a subject is slipping.
- **Roadmaps, goals, deadlines and a daily log.**
- **Prayer times and reminders**, with a calendar export.
- **Private and offline:** no account and no server of its own. Installable on phone and PC. Data stays in your browser, with backup and restore.

Plain HTML, CSS and JavaScript. No frameworks, no build step.

Made by [RYD1M](https://github.com/RYD1M), built with Claude.

## Getting started

The app starts empty. Press **Use the starter setup** for a ready-made routine you can change, or make your own:

1. **Settings → Starter setup → Download as .json**
2. Edit the file in any text editor: subjects, tasks, roadmaps, bad habits, deadlines and goals. A task can be plain text, or `{"text": "Workout", "days": ["Mon", "Wed", "Fri"]}` for certain days only.
3. **Upload my setup** and confirm what will be added.

Loading a setup only adds to what you have. XP and history are kept.

## Files

| Path | What it does |
|---|---|
| `index.html` | Page markup |
| `css/app.css` | All styles (older layers marked `v4`, `v10`–`v15` in comments) |
| `js/prayer.js` | Prayer time calculation, Prayers task updates, Today strip, settings |
| `js/reminders.js` | Notifications, close-day / untouched-subject nudges, calendar (.ics) export |
| `js/insights.js` | Stats → Patterns (weekdays, 4-week trend, streaks, slipping subjects) |
| `js/setup.js` | The built-in starter setup, its .json template and the loader |
| `js/app.js` | Core app: tasks, XP, ranks, history, stats, settings, roadmap, dreams |
| `js/fx.js`, `js/icons.js`, `js/intro.js` | System reactions (messages are in `LINES`), particles, emoji → line icons, boot screen |
| `js/pwa.js`, `sw.js`, `manifest.webmanifest` | Installable app + offline support |
| `icons/` | App icons |

Script order matters: `prayer.js`, `reminders.js`, `insights.js` and `setup.js` load **before** `app.js`; they register start-up hooks in `window.HS_HOOKS`, which `app.js` runs at the end of `init()`.

## Run locally

Opening `index.html` directly works, but install, offline mode and location need a web address. From this folder:

```
python -m http.server 8000
```

then open http://localhost:8000.

## Publishing an update

Change the files, bump the version in both `sw.js` (`VERSION`) and `index.html` (the `?v=` numbers), then commit and push. Installed copies download the new version in the background and offer a **Reload**.

## Storage keys

- `hs:*`: app data. These are exported in backups.
- `hsr:*`: which reminders already fired today. Device-only.

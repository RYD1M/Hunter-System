# Hunter System

**Live app: https://ryd1m.github.io/Hunter-System/**

[![Hunter System](icons/social-preview.png)](https://ryd1m.github.io/Hunter-System/)

A to-do app that treats your day like a quest log. Finish tasks to earn XP, climb from E-Rank, and keep your streak alive. Skip one, and the System will have something to say about it.

- **Your day on one screen:** what to do now, and what is left, with no scrolling.
- **Quests:** daily tasks, today-only tasks, tasks for chosen weekdays, and a queue for tomorrow. Edit, reorder or move them any time.
- **Progress:** XP, levels, ranks and streaks. Planned rest days never break a streak. Bad habits cost XP.
- **Stats:** weekly review, weekday patterns, a year heatmap, and a warning when a subject is slipping.
- **Roadmaps, goals, deadlines and a daily log.**
- **For everyone:** an optional row for daily prayer or quiet time. Choose your tradition (Buddhism, Christianity, Hinduism, Islam, Judaism, Sikhism), a non-religious quiet time, or write your own.
- **Reminders**, with a calendar export.
- **Private and offline:** no account and no server of its own. Installable on phone and PC. Data stays in your browser, with backup and restore.

Plain HTML, CSS and JavaScript. No frameworks, no build step.

Made by [RYD1M](https://github.com/RYD1M), built with Claude.

## Getting started

The app starts empty. Press **Build my quests** to make your own list in about two minutes, or **Use a ready-made plan** for a routine you can change. For a big plan, use a setup file:

1. **Settings → Quick setup → Download the example**
2. Edit the file in any text editor: subjects, tasks, roadmaps, bad habits, deadlines and goals. A task can be plain text, or `{"text": "Workout", "days": ["Mon", "Wed", "Fri"]}` for certain days only.
3. **Upload a setup file** and confirm what will be added.

Loading a setup only adds to what you have. XP and history are kept.

## How to get the most out of it

**Set it up small.** Start with 3 to 5 subjects and about 10 tasks a day. A short list you finish beats a long one you avoid.

**Write tasks you can clearly finish.** "Solve 1 problem" works better than "Study more". If you can't tell whether it's done, make it smaller.

**Use priorities honestly.** Mark only what truly matters as Critical. Those tasks come first on the board, so you start with the important work.

**Let the app do the repeating.** Daily tasks come back by themselves every morning. For things you don't do every day, press **⋯** next to the task and choose weekdays. A day with nothing planned won't break your streak.

### Your day, in three steps

1. **Morning:** open Today and look at **Do now**. It shows one task at a time, so you don't have to decide what to do.
2. **During the day:** press **Done** when you finish and **Skip** if it isn't the right moment. To pick a different task, press **⋯** and then **Do this now**. Use **Add task** for one-off things.
3. **Night:** press **Close day**, write one line about how it went, and save.

### Once a week

- Open **Stats** to see your weak days and any subject that is slipping.
- If you keep skipping a task, make it smaller, move it to another day, or delete it.
- Export a backup in **Settings**. Your data is only in your browser, so this is your safety copy.

### Big goals

Put large goals in **Roadmap** as small steps and work on one step at a time. Each finished step gives 100 XP, and finishing a whole roadmap gives a bonus. Add a **deadline** for anything with a date, and the next one always shows at the top. The step you are on also shows on Today.

### Faster on a computer

| Key | Action |
|---|---|
| `1` to `6` | Switch tabs |
| `D` | Mark the current task done |
| `S` | Skip it |
| `N` | Write in the log |
| `Ctrl` + `Z` | Undo a deleted or edited task, or a logged bad habit, for a few seconds |

### Good to know

- **Install it** from your browser's menu to open it like a normal app, even offline.
- **Reminders** work while the app is open or in the background. For alarms when it's closed, use the calendar export in Settings.
- **Phone and computer don't sync.** To move your data, export a backup on one and import it on the other.
- **Too many effects?** In Settings, Profile and effects, set System reactions to Calm or Off. Sounds have their own page in Settings.

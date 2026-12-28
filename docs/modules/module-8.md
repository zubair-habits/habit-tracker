# Module 8: First-time user demo

Written from the plan the owner approved on 2026-12-28.

## Goal

People who are new to the app can open one link, see it filled with example habits, be shown round in five steps, and then either start their own empty copy or give feedback through a Google Form. The real app and its data are not affected.

Version: **0.10.0** (0.8.1 and 0.9.0 are left for the app review of the same date). No database version change (schema stays 2).

## Decisions

1. **The demo is a mode of the same app**, on when the address contains `?demo=1`. The link to share is `https://zubair-habits.github.io/habit-tracker/?demo=1`. The normal link always opens the real app, and no update opens the demo by itself.
2. **Its own database.** The demo uses `habit-tracker-demo`; the real app keeps `habit-tracker`. The choice is made in one place, `js/mode.js`, before the database is opened.
3. **Its own theme memory.** The early theme copy in localStorage is `ht-demo-theme` in the demo and stays `ht-theme` in the real app.
4. **Demo data may be deleted and rebuilt** (owner approved). This is the third exception in section 6 of `CLAUDE.md`, and it is limited to `habit-tracker-demo`. The rebuild refuses to run on any other database.
5. **Backup and Restore are switched off in the demo**, both the buttons and the functions behind them, so a demo backup can never be restored over real habits. The 7-day banner does not show. CSV and the yearly PDF work, and their file names start with `demo-`.
6. **The demo does not ask for persistent storage.**
7. **The form is a link**, opened in a new tab. The Content Security Policy is unchanged.

## 1. Demo data

Built from today's date by `buildDemoData(today, nowMs)` in `js/demo-data.js`, a pure function that uses the app's own rules (`buildNewHabit`, `applyEdit`, `applyDiscontinue`, `buildCompletion`). It covers the 56 days before today.

| Habit | Schedule | What it shows |
|---|---|---|
| Morning run | Mon, Wed, Fri, 06:30 | Chosen weekdays, and one extra run on a Sunday |
| Read 20 pages | Every day, at the last quarter hour before the demo was built | A good streak; always left undone today, for the walkthrough |
| Meditate | Every day, 07:30 | A weak start that improves, with three late entries |
| Gym | Tue, Thu at 19:00, then Tue, Thu, Sat at 18:00 | A schedule changed part-way, with old days kept |
| Learn guitar | Sat, Sun, 17:00 | A discontinued habit whose history is kept |

- No completion is later than the moment the data is built.
- The habits have fixed ids (`demo-run` and so on), so the walkthrough can find Read 20 pages.
- The date it was built is kept in the demo database's settings (`demoBuiltOn`). Opening the demo on another day rebuilds the habits and completions; reopening it on the same day keeps what the visitor did.

## 2. Demo screen

- A bar at the top of every tab: "Demo", **Start my own** and **Feedback**.
- The walkthrough card sits above the tab bar: "1 of 5", the text, **Skip**, **Back** and **Next**. Next opens the right tab and outlines the part being described.

| Step | Tab | Text |
|---|---|---|
| 1 | Today | These are today's habits, with the time set for each one. |
| 2 | Today | Tap +, then Completed beside Read 20 pages. The app records the time and how early or late you were. |
| 3 | Habits | Tap the + beside Habits to add one. Pick its days and set a time. |
| 4 | Progress | Each ring is a day. A fuller ring means more habits done. |
| 5 | Settings | Your habits stay on this device. In the real app, this is where you back them up. |

- Step 2 changes to "Done. Today now shows the time you did it." once Read 20 pages is completed. Next works without it.
- After step 5: "Want to keep using it? Your own copy starts empty." with **Start my own**, **Give feedback** and **Keep exploring**.
- The step is remembered for the browser tab only (`sessionStorage`), so a reload does not start the walkthrough again.
- **Start my own** opens `./`, the real app.
- The form's address is `FEEDBACK_URL` in `js/mode.js`. While it is empty, both feedback links are hidden.

## 3. Real app

A card on Today, shown only when the database holds no habits at all, active or discontinued:
- "New here? See the demo", a link to `./?demo=1`.
- When the app is not running from the home screen: how to add it on Android and iPhone, before adding habits.

## 4. Files

- New: `js/mode.js`, `js/demo-data.js`, `js/demo.js`, `js/demo-view.js`, `tests/demo-data.test.js`.
- Changed: `index.html`, `styles.css`, `app.js`, `js/db.js`, `js/theme.js`, `js/theme-boot.js`, `js/backup.js`, `js/backup-view.js`, `js/year-view.js`, `js/today-view.js`, `sw.js` (`APP_FILES`), `version.js`, `tests/index.html`, `CLAUDE.md`.
- `js/demo.js`, `js/demo-data.js` and `js/demo-view.js` run only in the demo.

## 5. Checks

1. Tests: every existing test, and the demo data tests: every weekday and several times of day, nothing in the future, rows accepted by the backup checks, Read 20 pages undone today, one extra, late entries, the changed schedule, the discontinued habit, and the refusal to touch any database but the demo's.
2. Browser at 360 px, light and dark: real habits unchanged after the demo is opened, used, rebuilt and opened offline; the update from 0.8.0; the whole walkthrough; Backup and Restore off; both links; the card on an empty real app and its absence once there is a habit; no horizontal scroll or console errors.
3. Phone, by the owner after a backup and the merge: the update banner, About counts unchanged, the demo link, then About counts again. After that, one Android friend and one iPhone friend try the demo link before it is shared widely.

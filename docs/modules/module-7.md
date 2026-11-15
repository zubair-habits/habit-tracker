# Module 7: Clear indigo redesign

Written in the Claude Code session on 2026-11-15, from the design the owner approved there. From this module on, specs are written and built in the same Claude Code session (owner decision, 2026-11-15); section 14 of `CLAUDE.md` is changed to match.

## Goal

New look and navigation: a bottom tab bar replaces the header and the top-corner menu, the app opens on **Today**, the month calendar goes, Analysis becomes **Progress**, and Export moves into **Settings**. New light and dark colours, the Ocean habit palette and a new icon. No data rule changes, and no database version change (schema stays 2).

Version: **0.8.0**.

## What stays exactly as it is

- Storage format, `isScheduled`, counting rules, completions rules (section 10), backup, restore, CSV, Yearly PDF drawing.
- The manifest's `id`, `start_url` and `scope`, the address, the CSP.
- The only delete paths: Restore and Undo of one completion, both after confirmation.

## 1. Colours

| Token | Light | Dark |
|---|---|---|
| Page | `#f3f4fb` | `#12131c` |
| Card | `#ffffff` | `#1c1e2b` |
| Accent | `#4b50c8` | `#8b8ff0` |
| Soft tint | `#e3e5f4` | `#2a2c45` |
| Light bars | `#c9cbee` | `#3a3d66` |
| Muted text | `#5b5f7a` | `#9a9db8` |
| Text | `#1c1d2b` | `#e8e9f3` |
| Missed red | `#b3261e` | `#f2867f` |

- Text on the accent is white in light theme and `#12131c` in dark.
- The phone's status bar (`theme-color` meta) follows the page colour. The manifest's `theme_color` becomes `#4b50c8` and `background_color` `#f3f4fb`.
- Theme choice (System, Light, Dark) works as now.

## 2. Habit palette: Ocean

`PALETTE` in `js/habit-logic.js` becomes these eight, in this order (the order spreads close colours apart, so `firstFreeColour` gives distinct colours first):

| Name | Value |
|---|---|
| Deep blue | `#0077b6` |
| Teal | `#2a9d8f` |
| Sky | `#48cae4` |
| Navy | `#264653` |
| Seafoam | `#7fc8c0` |
| Cornflower | `#5390d9` |
| Cyan | `#00b4d8` |
| Slate | `#3d5a80` |

- A habit whose stored colour is not in the palette (made before 0.8.0) can still be edited without choosing a new colour: `validateInput` accepts the habit's existing colour through `options.existingColour`. Its swatch shows as an extra first choice in the form.
- In dark theme, every habit colour on screen is drawn 25% lighter (`color-mix(in srgb, colour 75%, #fff)`), so navy and slate stay visible. The stored colour does not change. The Yearly PDF keeps the stored colour (it prints on white).
- No custom colour picker.
- Old habits are **not** recoloured by the update. The owner's phone holds only test data and the owner will clear it after updating.

## 3. Icon

Option B, simplified: indigo `#4b50c8` square, a 3 × 3 grid of dots. Six dots filled in Ocean colours (Cyan, Sky, Seafoam, Teal in a repeating pattern) and the rest in `#6d72d6`; the bottom-right dot is a white ring. Everything sits inside the central 80% circle so the maskable crop keeps it whole. Files keep their names: `icons/icon-192.png`, `icons/icon-512.png`, `icons/icon-512-maskable.png` (the maskable one has the same artwork with the background running to the edges). Drawn locally with a Python script using only the standard library; the script is not kept in the repository.

## 4. Navigation

- A bottom tab bar, icons only, with an `aria-label` on each: **Today**, **Habits**, **+** (large, centre, accent circle), **Progress**, **Settings**. The selected tab is in the accent colour.
- The Today icon is a small rounded box showing today's day number. It updates on start and when the app comes back to the screen.
- The header, its title button and the top-corner menu are removed.
- Views are `main` (Today), `habits`, `progress`, `settings`. The back-button rules from Module 1 stay: Today is underneath every other view, and one back press returns to Today. An old address such as `#analysis` or `#export` opens Today.
- **+ opens the log sheet** (section 6). It is a dialog, not a view.
- The update banner and the 7-day backup banner stay, above the view.

## 5. Today

- Heading: weekday on a small line, then the date ("Sunday" / "15 November").
- One card per habit **scheduled today** (by `isScheduled`), oldest first: a colour bar on the left, the name, the set time on the right; below, either "Done 07:12 · 12 min late" (in the accent colour, using `formatClock` and `formatDeviation`, plus "· Late" if flagged), or "Not done yet".
- Extras and unscheduled habits are not shown here. Nothing on Today is tappable.
- No habits at all: "Add a habit from the Habits tab." Habits but none due today: "Nothing scheduled today."

## 6. Log sheet (+)

- Opens on today. Title row: ‹ arrow, the day ("Today, 15 Nov" for today, otherwise "Sat 14 Nov"), › arrow.
- ‹ goes back one day, down to the earliest `start` in any habit's active periods (or today if there are no habits); › stops at today. At either limit the arrow is disabled.
- Body: the Module 3 day sheet, unchanged in behaviour: scheduled habits with **Completed** or **Undo**, the "Also done" extras, and "Mark an extra". Late and deviation text as now. Undo asks for confirmation as now.
- Closing the sheet redraws Today and, if open, Progress.
- The month calendar and its code (`renderCalendar`, the grid, `dayDots`, month navigation) are removed. `dayDots` and `monthGrid` stay in `js/calendar-logic.js` only if still used (`monthGrid` is used by Progress Month).

## 7. Habits

- Title "Habits" with a small + button beside it (`aria-label` "Add habit"). No "Add habit" text button.
- Each row as now: colour dot, name, schedule line, then the completion % (all-time X / Y, as on the Progress tiles) in the accent colour, and a chevron. The Discontinued section stays.
- The edit form, discontinue, restart and History work as now, restyled.

## 8. Progress

Range buttons **Week**, **Month**, **Year** (segmented control; opens on Month). Under them a title row: ‹, the period ("9–15 Nov", "November 2026", "2026"), ›. ‹ goes back one period, down to the period holding the earliest active-period start; › stops at the current period.

All figures use `isScheduled`, `countDays` and the existing rules. The period's last counted day for a habit is the earlier of the period's end and `lastCountedDay` (so today counts only once completed).

**Day fraction** (charts only): for a date, the scheduled habits that day (all habits, so discontinued ones count inside their periods) and how many of them have a completion. Fraction = done / scheduled; no scheduled habits = no fraction. Today shows its fraction so far; future days show as "to come".

### Charts (SVG drawn by the app; Chart.js is no longer used)
- **Week:** a bar per day Monday to Sunday, filled to the day fraction over a soft-tint track. Future days are outlined. Day letters M T W T F S S are drawn inside the chart, centred under each bar; today's letter is in the accent colour.
- **Month (C2):** a Monday-start month grid. Each day is a ring that fills clockwise to the day fraction, with the day number inside. Future days are faint rings with faint numbers; today's number is bold accent. Days with nothing scheduled show an empty track.
- **Year (Y1):** one row per month, January to December, each a row of small day squares shaded in four steps by the day fraction (soft tint = 0, light bars < 50%, mid `#8a8de0` < 100%, accent = 100%). Days with nothing scheduled use the page colour. Days still to come are outlines. A "Less … More" key below.

### Tiles (three, under the chart)
- **Done:** sum of X over sum of Y for all habits in the period, as a percentage; "–" if Y is 0.
- **Current streak:** the number of days in a row, ending on the last day that counts, on which every scheduled habit was done. Days with nothing scheduled are skipped. Today counts only once all of today's habits are done; if today is not yet complete the run ends yesterday. Not limited to the period.
- **Late:** scheduled completions in the period flagged `late`.

### Habit rows
One row per habit with at least one scheduled day in the period (active first, then discontinued in muted text): colour dot, name, a small trend line, the period %. Trend points: Week = each scheduled day (1 done, 0 missed); Month = each Monday-start week's %; Year = each month's %. Fewer than two points: no line.

Tapping a row opens a sheet with the Module 5 text lines for that period: "X of Y scheduled days", counts (on time, late, missed, extra), timing, late timing, streak. No charts in it.

### Longest missed run
A card listing each habit from the rows: the longest run of scheduled days missed in a row inside the period, counted up to the habit's last counted day. A run of 1 shows "0". A run of 2 or more shows "−N" in missed red with its dates ("7–8 Nov"). The card heading reads "Longest missed run".

## 9. Settings

Cards in this order:
1. **Theme:** a segmented control System / Light / Dark (the existing radios, restyled).
2. **Backup:** Back up, Download instead, Restore, and the last-backup line, as now.
3. **Export:** "CSV for Excel" and "Yearly PDF". The Yearly PDF card moves here from the Export view unchanged (year, ticks, preview, Share PDF, Download instead). Its "reset when opened from the menu" rule now means "when Settings is opened from the tab bar".
4. **About:** as now.

The Export view and its duplicate Backup card are removed.

## 10. Files

- New: `js/progress-logic.js` (pure: periods, day fraction, tiles, trend points, missed runs), `js/progress-view.js`, `js/today-view.js`, `tests/progress-logic.test.js`.
- Changed: `index.html`, `styles.css`, `app.js`, `js/views.js`, `js/theme.js`, `js/calendar-view.js` (log sheet only), `js/habits-view.js`, `js/habit-logic.js` (palette, `existingColour`), `js/year-view.js` (view name), `sw.js` (`APP_FILES`), `manifest.webmanifest`, `icons/*.png`, `version.js`, `tests/index.html`, `tests/habit-logic.test.js` (palette values), `CLAUDE.md`.
- Removed from use: `js/analysis-view.js`, `js/charts.js` and `vendor/chart.umd.min.js` are taken out of `APP_FILES` and no longer imported. The files themselves are deleted only with the owner's approval. `js/analysis-logic.js` stays (the row sheet uses its text helpers).

## 11. Checks

1. Test page: every existing test passes (palette tests updated) and the new progress tests pass, including: week, month and year bounds; arrows' limits; day fraction with a discontinued habit; Done % across two habits; current streak across a day with nothing scheduled and with today incomplete; missed runs of 1, 2 and 3 across an unscheduled day; trend points.
2. Laptop, built-in browser at 360 px and at desktop width, light and dark: every tab, the log sheet back to an earlier day and Completed / Undo there, Progress Week / Month / Year and the arrows, a row sheet, Settings with Back up, Restore preview, CSV and a Yearly PDF preview. No horizontal scroll.
3. Phone, after the owner backs up and pushes: the update banner, About counts unchanged, the new icon (it may take a while to change), offline in airplane mode, the Android back button from each tab.

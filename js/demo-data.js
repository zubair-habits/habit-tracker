// The demo's example habits as a pure function (docs/modules/module-8.md, section 1).
// No database and no page access. It uses the app's own rules, so every row is one the
// real app could have written.
import { buildCompletion, intendedMs, versionOn } from './calendar-logic.js';
import { addDays, isoWeekday } from './dates.js';
import { applyDiscontinue, applyEdit, buildNewHabit } from './habit-logic.js';
import { isScheduled } from './schedule.js';

export const READ_ID = 'demo-read';
const DAYS_BACK = 56;
const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];

// Throws unless the open database is the demo's. Called before anything is deleted.
export function assertDemoDatabase(name) {
  if (name !== 'habit-tracker-demo') throw new Error(`Refused to rebuild "${name}": not the demo database.`);
}

// Local time rounded down to the last quarter hour, as "HH:MM".
function lastQuarterHour(nowMs) {
  const now = new Date(nowMs);
  const minutes = Math.floor(now.getMinutes() / 15) * 15;
  return `${String(now.getHours()).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

// 0 to 99, always the same for the same day and habit, so the data looks natural
// without being random.
function spread(ago, salt) {
  return (ago * 37 + ago * ago * 11 + salt * 53) % 100;
}

// Returns { habits, completions }. "ago" is a number of days before today.
export function buildDemoData(today, nowMs) {
  const start = addDays(today, -DAYS_BACK);
  const completions = [];

  const make = (id, order, name, colour, days, setTime) => buildNewHabit(
    { name, colour, repeat: true, days, date: null, setTime },
    start, id, intendedMs(start, '00:00') + order
  );

  // Marks one day, unless that moment has not come yet.
  function complete(habit, date, deviationMin) {
    const at = intendedMs(date, versionOn(habit, date).setTime) + deviationMin * 60000;
    if (at <= nowMs) completions.push(buildCompletion(habit, date, at));
  }

  // Marks the scheduled days that isDone(ago) accepts, 10 minutes early to 29 late.
  function fill(habit, salt, isDone, lateDays = []) {
    for (let ago = DAYS_BACK; ago >= 0; ago--) {
      const date = addDays(today, -ago);
      if (!isScheduled(habit, date) || !isDone(ago)) continue;
      const lateBy = lateDays.includes(ago) ? 780 : 0;
      complete(habit, date, lateBy + (spread(ago, salt) % 40) - 10);
    }
  }

  const run = make('demo-run', 0, 'Morning run', '#0077b6', [1, 3, 5], '06:30');
  fill(run, 1, (ago) => spread(ago, 1) < 80);
  // One extra: the latest Sunday that is at least two days ago.
  let sunday = addDays(today, -2);
  while (isoWeekday(sunday) !== 7) sunday = addDays(sunday, -1);
  complete(run, sunday, 95);

  const read = make(READ_ID, 1, 'Read 20 pages', '#2a9d8f', EVERY_DAY, lastQuarterHour(nowMs));
  fill(read, 2, (ago) => ago > 0 && (ago < 13 || spread(ago, 2) < 85));

  const meditate = make('demo-meditate', 2, 'Meditate', '#48cae4', EVERY_DAY, '07:30');
  const lateDays = [5, 17, 26];
  fill(meditate, 3, (ago) => lateDays.includes(ago) || spread(ago, 3) < 95 - 1.3 * ago, lateDays);

  const gym = applyEdit(
    make('demo-gym', 3, 'Gym', '#264653', [2, 4], '19:00'),
    { name: 'Gym', colour: '#264653', repeat: true, days: [2, 4, 6], date: null, setTime: '18:00' },
    addDays(today, -28)
  );
  fill(gym, 4, (ago) => spread(ago, 4) < 75);

  const guitar = make('demo-guitar', 4, 'Learn guitar', '#5390d9', [6, 7], '17:00');
  fill(guitar, 5, (ago) => ago > 21 && spread(ago, 5) < 60);
  const stopped = applyDiscontinue(guitar, completions, addDays(today, -21));

  return { habits: [run, read, meditate, gym, stopped], completions };
}

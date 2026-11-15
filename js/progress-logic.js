// Progress figures as pure functions (docs/modules/module-7.md).
// No database and no page access, so everything here can be tested on its own.
// "today" and dates are "YYYY-MM-DD" strings, passed in. Whether a day is scheduled
// is answered only by isScheduled, and X and Y only by countDays.
import { isScheduledCompletion, meanAndSpread, shortDate, streaks } from './analysis-logic.js';
import { addDays, isoWeekday, toDateStr } from './dates.js';
import { countDays, lastCountedDay } from './habit-logic.js';
import { isScheduled } from './schedule.js';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const PERIODS = [
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
];

const minDate = (a, b) => (a < b ? a : b);

function oldestFirst(habits) {
  return [...habits].sort((a, b) => a.createdAt - b.createdAt);
}

// "7 Nov" to "8 Nov" -> "7–8 Nov"; across months "30 Nov – 2 Dec".
export function dateSpan(from, to) {
  if (from === to) return shortDate(from);
  if (from.slice(0, 7) === to.slice(0, 7)) return `${Number(from.slice(8))}–${shortDate(to)}`;
  return `${shortDate(from)} – ${shortDate(to)}`;
}

// The period "offset" steps from the one holding today (0 = current, -1 = previous).
export function periodBounds(kind, offset, today) {
  const [y, m] = today.split('-').map(Number);
  if (kind === 'week') {
    const from = addDays(addDays(today, 1 - isoWeekday(today)), 7 * offset);
    const to = addDays(from, 6);
    return { from, to, title: dateSpan(from, to) };
  }
  if (kind === 'month') {
    const first = new Date(y, m - 1 + offset, 1);
    const from = toDateStr(first);
    const to = toDateStr(new Date(first.getFullYear(), first.getMonth() + 1, 0));
    return { from, to, title: `${MONTH_NAMES[first.getMonth()]} ${first.getFullYear()}` };
  }
  const year = y + offset;
  return { from: `${year}-01-01`, to: `${year}-12-31`, title: String(year) };
}

// The earliest start in any habit's active periods, or null with no habits.
export function earliestStart(habits) {
  const starts = habits.flatMap((h) => h.activePeriods.map((p) => p.start)).sort();
  return starts[0] ?? null;
}

// How far back the ‹ arrow may go: the period holding the earliest start (0 if none).
export function minOffset(kind, habits, today) {
  const first = earliestStart(habits);
  if (first === null || first >= periodBounds(kind, 0, today).from) return 0;
  let offset = 0;
  while (periodBounds(kind, offset, today).from > first) offset -= 1;
  return offset;
}

function doneKeys(completions) {
  return new Set(completions.map((c) => `${c.habitId}|${c.date}`));
}

// One entry per date from..to: how many habits were scheduled and how many of
// those have a completion. Discontinued habits count inside their periods.
export function dayFractions(habits, completions, from, to) {
  const done = doneKeys(completions);
  const days = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    let scheduled = 0;
    let completed = 0;
    for (const habit of habits) {
      if (!isScheduled(habit, date)) continue;
      scheduled += 1;
      if (done.has(`${habit.id}|${date}`)) completed += 1;
    }
    days.push({ date, scheduled, done: completed, fraction: scheduled === 0 ? null : completed / scheduled });
  }
  return days;
}

// Year squares: 'none' (nothing scheduled), then 0 to 3 from nothing done to all done.
export function shadeStep(fraction) {
  if (fraction === null) return 'none';
  if (fraction === 0) return 0;
  if (fraction < 0.5) return 1;
  if (fraction < 1) return 2;
  return 3;
}

// The habit's last counted day inside the period (today only once completed).
export function lastDayIn(habit, completions, to, today) {
  return minDate(to, lastCountedDay(habit, completions, today));
}

function hasScheduledDay(habit, from, to) {
  for (let date = from; date <= to; date = addDays(date, 1)) {
    if (isScheduled(habit, date)) return true;
  }
  return false;
}

// Longest run of scheduled days missed in a row, from..lastDay.
export function longestMissedRun(habit, completions, from, lastDay) {
  const done = doneKeys(completions.filter((c) => c.habitId === habit.id));
  let best = { length: 0, start: null, end: null };
  let run = 0;
  let start = null;
  for (let date = from; date <= lastDay; date = addDays(date, 1)) {
    if (!isScheduled(habit, date)) continue;
    if (done.has(`${habit.id}|${date}`)) {
      run = 0;
      continue;
    }
    if (run === 0) start = date;
    run += 1;
    if (run > best.length) best = { length: run, start, end: date };
  }
  return best;
}

// What the missed-run card shows: "0" for no run or a run of one, else "−N".
export function missedRunText(run) {
  return run.length >= 2 ? `−${run.length}` : '0';
}

// Trend points: Week = each scheduled day (1 or 0); Month = each Monday-start
// week's %; Year = each month's %. Parts with no scheduled days are left out.
export function trendPoints(habit, completions, kind, from, lastDay) {
  if (lastDay < from) return [];
  if (kind === 'week') {
    const done = doneKeys(completions.filter((c) => c.habitId === habit.id));
    const points = [];
    for (let date = from; date <= lastDay; date = addDays(date, 1)) {
      if (isScheduled(habit, date)) points.push(done.has(`${habit.id}|${date}`) ? 1 : 0);
    }
    return points;
  }
  const parts = [];
  let start = from;
  while (start <= lastDay) {
    let end;
    if (kind === 'month') end = addDays(start, 7 - isoWeekday(start));
    else {
      const [y, m] = start.split('-').map(Number);
      end = toDateStr(new Date(y, m, 0));
    }
    parts.push([start, minDate(end, lastDay)]);
    start = addDays(end, 1);
  }
  return parts
    .map(([a, b]) => countDays(habit, completions, b, a))
    .filter(({ y }) => y > 0)
    .map(({ x, y }) => Math.round((100 * x) / y));
}

// Days in a row, ending on the last day that counts, on which every scheduled habit
// was done. Days with nothing scheduled are skipped. Today counts only once all of
// today's habits are done; otherwise the run ends yesterday.
export function currentStreak(habits, completions, today) {
  const first = earliestStart(habits);
  if (first === null) return 0;
  const done = doneKeys(completions);
  const dayState = (date) => {
    const due = habits.filter((h) => isScheduled(h, date));
    if (due.length === 0) return 'none';
    return due.every((h) => done.has(`${h.id}|${date}`)) ? 'all' : 'some';
  };

  let streak = 0;
  let date = today;
  if (dayState(today) === 'some') date = addDays(today, -1);
  for (; date >= first; date = addDays(date, -1)) {
    const state = dayState(date);
    if (state === 'none') continue;
    if (state === 'some') break;
    streak += 1;
  }
  return streak;
}

// Everything the Progress tab shows below the chart, for one period.
export function progressModel(habits, completions, kind, offset, today) {
  const { from, to, title } = periodBounds(kind, offset, today);
  const seenTo = minDate(to, today);
  let sumX = 0;
  let sumY = 0;

  const rows = oldestFirst(habits)
    .filter((habit) => from <= seenTo && hasScheduledDay(habit, from, seenTo))
    .map((habit) => {
      const lastDay = lastDayIn(habit, completions, to, today);
      const { x, y } = lastDay < from ? { x: 0, y: 0 } : countDays(habit, completions, lastDay, from);
      sumX += x;
      sumY += y;
      return {
        habit,
        x,
        y,
        percent: y === 0 ? null : Math.round((100 * x) / y),
        trend: trendPoints(habit, completions, kind, from, lastDay),
        missedRun: longestMissedRun(habit, completions, from, lastDay),
        lastDay,
      };
    });
  rows.sort((a, b) => Number(a.habit.status === 'discontinued') - Number(b.habit.status === 'discontinued'));

  const ids = new Set(habits.map((h) => h.id));
  const byId = new Map(habits.map((h) => [h.id, h]));
  const late = completions.filter((c) => ids.has(c.habitId) && c.late && from <= c.date && c.date <= to
    && isScheduled(byId.get(c.habitId), c.date)).length;

  return {
    from,
    to,
    title,
    rows,
    donePercent: sumY === 0 ? null : Math.round((100 * sumX) / sumY),
    late,
    streak: currentStreak(habits, completions, today),
  };
}

// The row sheet's figures for one habit and period, in the same shape as
// habitSummary in js/analysis-logic.js, so its text helpers can be reused.
export function periodSummary(habit, completions, from, to, today) {
  const lastDay = lastDayIn(habit, completions, to, today);
  const { x, y } = lastDay < from ? { x: 0, y: 0 } : countDays(habit, completions, lastDay, from);
  const own = completions.filter((c) => c.habitId === habit.id);
  const inside = (c, end) => from <= c.date && c.date <= end;
  const scheduled = own.filter((c) => isScheduledCompletion(habit, c) && inside(c, lastDay));
  const onTime = scheduled.filter((c) => !c.late);
  const late = scheduled.filter((c) => c.late);
  const extra = own.filter((c) => !isScheduledCompletion(habit, c) && inside(c, minDate(to, today)));
  const { current, best } = streaks(habit, completions, lastCountedDay(habit, completions, today));
  return {
    habitId: habit.id,
    lastDay,
    from,
    x,
    y,
    percent: y === 0 ? null : Math.round((100 * x) / y),
    missed: y - x,
    onTime: onTime.length,
    late: late.length,
    extra: extra.length,
    timing: meanAndSpread(onTime.map((c) => c.deviationMin)),
    lateTiming: meanAndSpread(late.map((c) => c.deviationMin)),
    currentStreak: habit.status === 'discontinued' ? null : current,
    bestStreak: best,
  };
}

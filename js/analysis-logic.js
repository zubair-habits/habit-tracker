// Streaks, timing and the text lines of the Progress habit sheet, as pure functions
// (docs/modules/module-5.md). No database and no page access, so everything here can be
// tested on its own. "today" and dates are "YYYY-MM-DD" strings, passed in. Whether a day is
// scheduled is answered only by isScheduled, and X and Y only by countDays.
import { formatDeviation } from './calendar-logic.js';
import { addDays, parseDateStr } from './dates.js';
import { isScheduled } from './schedule.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Scheduled or extra is decided here, never by the stored "extra" flag.
export function isScheduledCompletion(habit, c) {
  return isScheduled(habit, c.date);
}

// spread is the population standard deviation. Nothing is rounded here.
export function meanAndSpread(values) {
  const n = values.length;
  if (n === 0) return { n, mean: null, spread: null };
  const mean = values.reduce((sum, v) => sum + v, 0) / n;
  if (n < 2) return { n, mean, spread: null };
  const squares = values.reduce((sum, v) => sum + (v - mean) ** 2, 0);
  return { n, mean, spread: Math.sqrt(squares / n) };
}

function firstActiveDay(habit) {
  return habit.activePeriods.map((p) => p.start).sort()[0] ?? null;
}

function completionsOf(habit, completions) {
  return completions.filter((c) => c.habitId === habit.id);
}

// Consecutive scheduled days completed, skipping unscheduled days. Always all-time.
export function streaks(habit, completions, lastDay) {
  const first = firstActiveDay(habit);
  if (first === null) return { current: 0, best: 0 };

  const done = new Set(completionsOf(habit, completions).map((c) => c.date));
  let current = 0;
  let best = 0;
  for (let date = first; date <= lastDay; date = addDays(date, 1)) {
    if (isScheduled(habit, date)) {
      current = done.has(date) ? current + 1 : 0;
      if (current > best) best = current;
    }
  }
  return { current, best };
}

// "2026-11-02" -> "2 Nov".
export function shortDate(date) {
  const parsed = parseDateStr(date);
  return `${parsed.getDate()} ${MONTHS[parsed.getMonth()]}`;
}

export function percentLine(summary) {
  if (summary.y === 0) return 'No scheduled days in this range.';
  return `${summary.x} of ${summary.y} scheduled days`;
}

export function countsLine(summary) {
  return `On time ${summary.onTime} · Late ${summary.late} · Missed ${summary.missed} · Extra ${summary.extra}`;
}

function roundedDeviation(mean) {
  const min = Math.round(mean);
  return min === 0 ? 'on time' : formatDeviation(min);
}

export function timingLine(timing) {
  if (timing.n === 0) return 'No on-time completions yet.';
  if (timing.n === 1) return `Timing: ${roundedDeviation(timing.mean)} (1 completion)`;
  return `Timing: average ${roundedDeviation(timing.mean)}, spread ± ${Math.round(timing.spread)} min`;
}

export function lateLine(lateTiming) {
  if (lateTiming.n === 0) return '';
  return `Late: ${lateTiming.n}, average ${roundedDeviation(lateTiming.mean)}`;
}

export function streakLine(summary) {
  if (summary.currentStreak === null) return `Best streak ${summary.bestStreak}`;
  return `Streak ${summary.currentStreak} · Best ${summary.bestStreak}`;
}

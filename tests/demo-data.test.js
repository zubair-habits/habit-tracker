// Test cases for the demo data (docs/modules/module-8.md).
// Runs in the browser (tests/index.html, via Live Server) and in Node:
//   node tests/demo-data.test.js
import { buildBackup, validateBackup } from '../js/backup-logic.js';
import { addDays, parseDateStr } from '../js/dates.js';
import { assertDemoDatabase, buildDemoData, READ_ID } from '../js/demo-data.js';
import { validateInput } from '../js/habit-logic.js';
import { isScheduled } from '../js/schedule.js';

// A fortnight of days across a year end, at four times of day.
const moments = [];
for (let i = 0; i < 14; i++) {
  const today = addDays('2026-12-26', i);
  for (const [h, m] of [[0, 4], [6, 50], [13, 30], [23, 59]]) {
    moments.push({ today, nowMs: parseDateStr(today).setHours(h, m, 0, 0) });
  }
}
const built = moments.map((moment) => ({ ...moment, ...buildDemoData(moment.today, moment.nowMs) }));

// "all", or the first moment that fails.
const every = (check) => {
  const bad = built.find((b) => !check(b));
  return bad ? `${bad.today} ${new Date(bad.nowMs).toTimeString().slice(0, 5)}` : 'all';
};
const habitOf = (b, id) => b.habits.find((h) => h.id === id);
const rowsOf = (b, id) => b.completions.filter((c) => c.habitId === id);
const rebuild = (name) => {
  try {
    assertDemoDatabase(name);
    return 'allowed';
  } catch (err) {
    return 'refused';
  }
};

const cases = [
  ['Rebuild refuses the real database', () => rebuild('habit-tracker'), 'refused'],
  ['Rebuild refuses a missing name', () => rebuild(undefined), 'refused'],
  ['Rebuild allows the demo database', () => rebuild('habit-tracker-demo'), 'allowed'],
  ['The backup checks accept every row', () => every((b) => validateBackup(buildBackup(
    { habits: b.habits, completions: b.completions, settings: [] },
    { appVersion: 'test', schemaVersion: 2, nowMs: b.nowMs }
  )) === null), 'all'],
  ['The habit form would accept every habit', () => every((b) => b.habits.every((h) => {
    const version = h.schedule[h.schedule.length - 1];
    return validateInput({ ...version, name: h.name, colour: h.colour }, b.today).length === 0;
  })), 'all'],
  ['Nothing is completed in the future', () => every((b) => b.completions.every(
    (c) => c.completedAt <= b.nowMs && c.date <= b.today
  )), 'all'],
  ['Five habits, four of them active', () => every((b) => b.habits.length === 5
    && b.habits.filter((h) => h.status === 'active').length === 4), 'all'],
  ['Read is due today and not done', () => every((b) => isScheduled(habitOf(b, READ_ID), b.today)
    && !rowsOf(b, READ_ID).some((c) => c.date === b.today)), 'all'],
  ['Read is set less than 15 minutes ago', () => every((b) => {
    const [h, m] = habitOf(b, READ_ID).schedule[0].setTime.split(':').map(Number);
    const ago = (b.nowMs - parseDateStr(b.today).setHours(h, m, 0, 0)) / 60000;
    return ago >= 0 && ago < 15;
  }), 'all'],
  ['Read has a streak of 11 days before yesterday', () => every((b) => {
    const dates = new Set(rowsOf(b, READ_ID).map((c) => c.date));
    return Array.from({ length: 11 }, (_, i) => addDays(b.today, -2 - i)).every((d) => dates.has(d));
  }), 'all'],
  ['Exactly one extra, a Morning run', () => every((b) => {
    const extras = b.completions.filter((c) => c.extra);
    return extras.length === 1 && extras[0].habitId === 'demo-run';
  }), 'all'],
  ['Exactly three late entries, all Meditate', () => every((b) => {
    const late = b.completions.filter((c) => c.late);
    return late.length === 3 && late.every((c) => c.habitId === 'demo-meditate');
  }), 'all'],
  ['Meditate improves', () => every((b) => {
    const middle = addDays(b.today, -28);
    const rows = rowsOf(b, 'demo-meditate');
    const recent = rows.filter((c) => c.date >= middle).length;
    return recent > 1.2 * (rows.length - recent);
  }), 'all'],
  ['Gym keeps its old schedule beside the new one', () => every((b) => habitOf(b, 'demo-gym').schedule
    .map((v) => `${v.days.join()} ${v.setTime}`).join(' | ') === '2,4 19:00 | 2,4,6 18:00'), 'all'],
  ['Learn guitar ended three weeks ago, with history', () => every((b) => {
    const { end } = habitOf(b, 'demo-guitar').activePeriods[0];
    return end === addDays(b.today, -22) && rowsOf(b, 'demo-guitar').length >= 3;
  }), 'all'],
];

const results = cases.map(([label, fn, expected]) => {
  let actual;
  try {
    actual = fn();
  } catch (err) {
    actual = `error: ${err.message}`;
  }
  return { label, expected, actual, pass: actual === expected };
});

const passed = results.filter((r) => r.pass).length;
const total = `${passed} / ${results.length} passed`;
const allPassed = passed === results.length;
const lineOf = (r) => `${r.pass ? 'PASS' : 'FAIL'}  ${r.label}  (expected ${JSON.stringify(r.expected)}, got ${JSON.stringify(r.actual)})`;

for (const r of results) {
  if (r.pass) console.log(lineOf(r)); else console.error(lineOf(r));
}
console.log(total);

if (typeof document !== 'undefined') {
  const summary = document.getElementById('demo-summary');
  summary.textContent = total;
  summary.className = allPassed ? 'pass' : 'fail';
  const list = document.getElementById('demo-results');
  for (const r of results) {
    const li = document.createElement('li');
    li.className = r.pass ? 'pass' : 'fail';
    li.textContent = lineOf(r);
    list.appendChild(li);
  }
} else if (typeof process !== 'undefined' && !allPassed) {
  process.exitCode = 1;
}

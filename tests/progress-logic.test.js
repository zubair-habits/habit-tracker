// Test cases for the Progress figures (docs/modules/module-7.md).
// Runs in the browser (tests/index.html) and in Node:
//   node tests/progress-logic.test.js
import {
  currentStreak, dateSpan, dayFractions, earliestStart, longestMissedRun, minOffset, missedRunText,
  PERIODS, periodBounds, periodSummary, progressModel, shadeStep, trendPoints,
} from '../js/progress-logic.js';

function habit(id, days, start, end = null, createdAt = 1) {
  return {
    id,
    name: id,
    colour: '#0077b6',
    status: end === null ? 'active' : 'discontinued',
    createdAt,
    activePeriods: [{ start, end }],
    schedule: [{ from: start, repeat: true, days, date: null, setTime: '07:00' }],
  };
}
const done = (habitId, date, late = false) => ({
  habitId, date, setTime: '07:00', completedAt: 0, deviationMin: late ? 800 : 0, late, extra: false,
});
const EVERY = [1, 2, 3, 4, 5, 6, 7];
const MWF = [1, 3, 5];

const TODAY = '2026-11-15'; // a Sunday

// Missed runs and trends: Gym on Mon, Wed, Fri, done only on 2 and 9 Nov.
const gym = habit('Gym', MWF, '2026-11-02');
const gymDone = [done('Gym', '2026-11-02'), done('Gym', '2026-11-09')];

// Fractions: A every day; B Mon, Wed, Fri, discontinued after 10 Nov.
const a1 = habit('A', EVERY, '2026-11-01');
const b1 = habit('B', MWF, '2026-11-01', '2026-11-10');

// Streak and model: A every day and C Tue, Thu from 10 Nov; B as above, made first.
const a = habit('A', EVERY, '2026-11-10', null, 1);
const c = habit('C', [2, 4], '2026-11-10', null, 2);
const b = habit('B', MWF, '2026-11-01', '2026-11-10', 0);
const streakDone = ['2026-11-12', '2026-11-13', '2026-11-14', '2026-11-15'].map((d) => done('A', d))
  .concat([done('C', '2026-11-12')]);
const modelDone = [
  ...['2026-11-12', '2026-11-14', '2026-11-15'].map((d) => done('A', d)),
  done('A', '2026-11-13', true),
  done('C', '2026-11-12'),
  done('C', '2026-11-14', true), // an extra on a Saturday: not counted as late
];

const fr = (habits, comps, date) => {
  const [d] = dayFractions(habits, comps, date, date);
  return [d.scheduled, d.done, d.fraction];
};

const cases = [
  // Periods
  ['PERIODS keys', () => PERIODS.map((p) => p.key), ['week', 'month', 'year']],
  ['Week now', () => periodBounds('week', 0, TODAY), { from: '2026-11-09', to: '2026-11-15', title: '9–15 Nov' }],
  ['Week before', () => periodBounds('week', -1, TODAY), { from: '2026-11-02', to: '2026-11-08', title: '2–8 Nov' }],
  ['Week across a month end', () => periodBounds('week', 0, '2026-12-02'), { from: '2026-11-30', to: '2026-12-06', title: '30 Nov – 6 Dec' }],
  ['Week starting on today, a Monday', () => periodBounds('week', 0, '2026-11-16').from, '2026-11-16'],
  ['Month now', () => periodBounds('month', 0, TODAY), { from: '2026-11-01', to: '2026-11-30', title: 'November 2026' }],
  ['Month 11 back crosses a year', () => periodBounds('month', -11, TODAY), { from: '2025-12-01', to: '2025-12-31', title: 'December 2025' }],
  ['February 2028 has 29 days', () => periodBounds('month', 15, TODAY).to, '2028-02-29'],
  ['Year now', () => periodBounds('year', 0, TODAY), { from: '2026-01-01', to: '2026-12-31', title: '2026' }],
  ['Year before', () => periodBounds('year', -1, TODAY).title, '2025'],

  // Arrow limits
  ['earliestStart with no habits', () => earliestStart([]), null],
  ['earliestStart picks the earliest', () => earliestStart([a, b, gym]), '2026-11-01'],
  ['minOffset with no habits', () => minOffset('week', [], TODAY), 0],
  ['minOffset week, start 5 Nov', () => minOffset('week', [habit('X', EVERY, '2026-11-05')], TODAY), -1],
  ['minOffset week, start this week', () => minOffset('week', [a], TODAY), 0],
  ['minOffset month, start 5 Nov', () => minOffset('month', [habit('X', EVERY, '2026-11-05')], TODAY), 0],
  ['minOffset month, start 31 Oct', () => minOffset('month', [habit('X', EVERY, '2026-10-31')], TODAY), -1],
  ['minOffset year, start 31 Dec 2025', () => minOffset('year', [habit('X', EVERY, '2025-12-31')], TODAY), -1],

  // Day fractions
  ['Monday 9 Nov: both due, one done', () => fr([a1, b1], [done('A', '2026-11-09')], '2026-11-09'), [2, 1, 0.5]],
  ['Wednesday 11 Nov: B has ended', () => fr([a1, b1], [], '2026-11-11'), [1, 0, 0]],
  ['Before any start: nothing due', () => fr([a1, b1], [], '2026-10-31'), [0, 0, null]],
  ['dayFractions length for a week', () => dayFractions([a1], [], '2026-11-09', '2026-11-15').length, 7],
  ['shadeStep', () => [null, 0, 0.25, 0.5, 0.99, 1].map(shadeStep), ['none', 0, 1, 2, 2, 3]],

  // Longest missed run
  ['Run of 3 across a weekend', () => longestMissedRun(gym, gymDone, '2026-11-01', '2026-11-16'), { length: 3, start: '2026-11-11', end: '2026-11-16' }],
  ['Run of 2 across an unscheduled day', () => longestMissedRun(gym, gymDone, '2026-11-01', '2026-11-08'), { length: 2, start: '2026-11-04', end: '2026-11-06' }],
  ['Run of 1', () => longestMissedRun(gym, gymDone, '2026-11-01', '2026-11-04').length, 1],
  ['Run inside a later period only', () => longestMissedRun(gym, gymDone, '2026-11-09', '2026-11-13'), { length: 2, start: '2026-11-11', end: '2026-11-13' }],
  ['No misses', () => longestMissedRun(gym, gymDone, '2026-11-02', '2026-11-02'), { length: 0, start: null, end: null }],
  ['missedRunText 0', () => missedRunText({ length: 0 }), '0'],
  ['missedRunText 1 shows 0', () => missedRunText({ length: 1 }), '0'],
  ['missedRunText 2', () => missedRunText({ length: 2 }), '−2'],
  ['missedRunText 3', () => missedRunText({ length: 3 }), '−3'],
  ['dateSpan in one month', () => dateSpan('2026-11-11', '2026-11-16'), '11–16 Nov'],
  ['dateSpan across months', () => dateSpan('2026-11-30', '2026-12-02'), '30 Nov – 2 Dec'],
  ['dateSpan of one day', () => dateSpan('2026-11-07', '2026-11-07'), '7 Nov'],

  // Trend points
  ['Trend week', () => trendPoints(gym, gymDone, 'week', '2026-11-09', '2026-11-15'), [1, 0, 0]],
  ['Trend month by weeks', () => trendPoints(gym, gymDone, 'month', '2026-11-01', '2026-11-16'), [33, 33, 0]],
  ['Trend year by months', () => trendPoints(gym, gymDone, 'year', '2026-01-01', '2026-11-16'), [29]],
  ['Trend with lastDay before from', () => trendPoints(gym, gymDone, 'month', '2026-11-01', '2026-10-31'), []],

  // Current streak
  ['Streak with today done', () => currentStreak([a, c], streakDone, TODAY), 4],
  ['Streak with today not yet done', () => currentStreak([a, c], streakDone.filter((x) => x.date !== TODAY), TODAY), 3],
  ['Streak skips days with nothing due', () => currentStreak([gym], ['2026-11-02', '2026-11-04', '2026-11-06', '2026-11-09'].map((d) => done('Gym', d)), '2026-11-10'), 4],
  ['Streak with no habits', () => currentStreak([], [], TODAY), 0],

  // The model
  ['Model rows: active first, then discontinued', () => progressModel([b, a, c], modelDone, 'week', 0, TODAY).rows.map((r) => r.habit.name), ['A', 'C', 'B']],
  ['Model A: 4 of 6', () => { const r = progressModel([b, a, c], modelDone, 'week', 0, TODAY).rows[0]; return [r.x, r.y, r.percent]; }, [4, 6, 67]],
  ['Model C counts to yesterday', () => { const r = progressModel([b, a, c], modelDone, 'week', 0, TODAY).rows[1]; return [r.x, r.y, r.lastDay]; }, [1, 2, '2026-11-14']],
  ['Model Done % across three habits', () => progressModel([b, a, c], modelDone, 'week', 0, TODAY).donePercent, 56],
  ['Model Late leaves out the extra', () => progressModel([b, a, c], modelDone, 'week', 0, TODAY).late, 1],
  ['Model streak', () => progressModel([b, a, c], modelDone, 'week', 0, TODAY).streak, 4],
  ['Model title', () => progressModel([b, a, c], modelDone, 'week', 0, TODAY).title, '9–15 Nov'],
  ['Model with nothing in the period', () => { const m = progressModel([b], [], 'week', -2, TODAY); return [m.rows.length, m.donePercent]; }, [0, null]],
  ['periodSummary of A this week', () => {
    const r = periodSummary(a, modelDone, '2026-11-09', '2026-11-15', TODAY);
    return [r.x, r.y, r.missed, r.onTime, r.late, r.extra, r.currentStreak, r.bestStreak];
  }, [4, 6, 2, 3, 1, 0, 4, 4]],
  ['periodSummary counts the Saturday extra for C', () => {
    const r = periodSummary(c, modelDone, '2026-11-09', '2026-11-15', TODAY);
    return [r.x, r.y, r.extra, r.late];
  }, [1, 2, 1, 0]],
  ['Model future period has no rows', () => progressModel([a], [], 'week', 1, TODAY).rows.length, 0],
];

const results = cases.map(([label, fn, expected]) => {
  let actual;
  try {
    actual = fn();
  } catch (err) {
    actual = `threw: ${err.message}`;
  }
  return { label, expected, actual, pass: JSON.stringify(actual) === JSON.stringify(expected) };
});

const passed = results.filter((r) => r.pass).length;
const allPassed = passed === results.length;
const total = `${passed} / ${results.length} passed`;

if (typeof document !== 'undefined') {
  const summaryLine = document.getElementById('progress-summary');
  summaryLine.textContent = total;
  summaryLine.className = allPassed ? 'pass' : 'fail';
  const list = document.getElementById('progress-results');
  for (const r of results) {
    const li = document.createElement('li');
    li.className = r.pass ? 'pass' : 'fail';
    li.textContent = `${r.pass ? 'PASS' : 'FAIL'}  ${r.label}  (expected ${JSON.stringify(r.expected)}, got ${JSON.stringify(r.actual)})`;
    list.appendChild(li);
  }
} else if (typeof process !== 'undefined') {
  console.log(total);
  if (!allPassed) process.exitCode = 1;
}

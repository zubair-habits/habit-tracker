// The log sheet behind the + tab (docs/modules/module-7.md): one day at a time,
// from today back to the earliest habit start, with Completed, Undo and extras
// as in the Module 3 day sheet. Names are always written with textContent.
import { refreshAbout } from './about.js';
import { dayEntries, formatClock, formatDeviation } from './calendar-logic.js';
import { completionsBetween, markCompleted, undoCompletion } from './completions.js';
import { addDays, isoWeekday, todayStr } from './dates.js';
import { confirmDialog } from './dialog.js';
import { formatDate } from './habit-logic.js';
import { listHabits } from './habits.js';
import { earliestStart } from './progress-logic.js';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const el = (id) => document.getElementById(id);

let sheetDate = null;
let busy = false;

// Today and Progress listen for this and redraw.
export function dataChanged() {
  document.dispatchEvent(new CustomEvent('ht-data-changed'));
}

// "Today, 15 Nov" or "Sat 14 Nov".
function sheetTitle(date, today) {
  const [, m, d] = date.split('-').map(Number);
  const day = `${d} ${MONTHS[m - 1]}`;
  return date === today ? `Today, ${day}` : `${WEEKDAYS[isoWeekday(date) - 1]} ${day}`;
}

// The question asked before any Undo, here and on Today. Resolves to true or false.
export function confirmUndo(habit, completion) {
  return confirmDialog({
    title: 'Undo completion?',
    message: `${habit.name}, ${formatDate(completion.date)}, completed at ${formatClock(completion.completedAt)}. Remove this completion?`,
    confirmLabel: 'Remove',
    cancelLabel: 'Keep',
    danger: true,
  });
}

// ---------- The sheet ----------

function showSheetError(message) {
  el('day-error').textContent = message;
  el('day-error').hidden = !message;
}

function resultText(completion, extra) {
  const parts = [
    `Completed ${formatClock(completion.completedAt)}`,
    formatDeviation(completion.deviationMin),
  ];
  if (completion.late) parts.push('Late');
  if (extra) parts.push('Extra');
  return parts.join(' · ');
}

function dayRow(entry, date, { extra }) {
  const { habit, completion, setTime } = entry;

  const row = document.createElement('li');
  row.className = 'day-row';
  row.dataset.habit = habit.name;

  const dot = document.createElement('span');
  dot.className = 'dot';
  dot.style.setProperty('--hc', habit.colour);

  const text = document.createElement('span');
  text.className = 'habit-text';
  const name = document.createElement('span');
  name.className = 'habit-name';
  name.textContent = habit.name;
  const time = document.createElement('span');
  time.className = 'habit-schedule';
  time.textContent = setTime ? `Set time ${setTime}` : '';
  text.append(name, time);
  if (completion) {
    const result = document.createElement('span');
    result.className = 'day-result';
    result.textContent = resultText(completion, extra);
    text.append(result);
  }

  row.append(dot, text);

  if (completion) {
    const undo = document.createElement('button');
    undo.type = 'button';
    undo.className = 'secondary';
    undo.textContent = 'Undo';
    undo.addEventListener('click', () => onUndo(habit, completion));
    row.append(undo);
  } else if (entry.canMark === null) {
    const mark = document.createElement('button');
    mark.type = 'button';
    mark.className = 'primary';
    mark.textContent = 'Completed';
    mark.addEventListener('click', () => onMark(habit, date));
    row.append(mark);
  }
  return row;
}

function rowList(entries, date, options) {
  const list = document.createElement('ul');
  list.className = 'day-list';
  list.append(...entries.map((entry) => dayRow(entry, date, options)));
  return list;
}

function heading(text) {
  const h3 = document.createElement('h3');
  h3.textContent = text;
  return h3;
}

function note(text) {
  const p = document.createElement('p');
  p.className = 'placeholder';
  p.textContent = text;
  return p;
}

async function renderSheet() {
  if (sheetDate === null) return;
  const date = sheetDate;
  const today = todayStr();
  const [habits, completions] = await Promise.all([listHabits(), completionsBetween(date, date)]);
  const entries = dayEntries(habits, completions, date, today);

  const parts = [];
  if (entries.scheduled.length > 0) {
    parts.push(heading('Scheduled'), rowList(entries.scheduled, date, { extra: false }));
  }
  if (entries.extras.length > 0) {
    parts.push(
      heading(date === today ? 'Also done today' : 'Also done on this day'),
      rowList(entries.extras, date, { extra: true })
    );
  }
  if (!entries.future && entries.extraCandidates.length > 0) {
    const details = document.createElement('details');
    details.className = 'day-extras';
    const summary = document.createElement('summary');
    summary.textContent = 'Mark an extra';
    details.append(summary, rowList(entries.extraCandidates, date, { extra: true }));
    parts.push(details);
  }
  if (parts.length === 0) parts.push(note('Nothing scheduled on this day.'));
  if (entries.future) parts.push(note("Future days can't be marked yet."));

  el('day-title').textContent = sheetTitle(date, today);
  el('day-prev').disabled = date <= earliestStart(habits) || earliestStart(habits) === null;
  el('day-next').disabled = date >= today;
  el('day-body').replaceChildren(...parts);
}

async function write(fn) {
  if (busy) return;
  busy = true;
  showSheetError('');
  try {
    await fn();
  } catch (err) {
    console.error(err);
    showSheetError(err.message || 'Could not save.');
  } finally {
    busy = false;
  }
  try {
    await renderSheet();
    await refreshAbout();
    dataChanged();
  } catch (err) {
    console.error(err);
  }
}

function onMark(habit, date) {
  return write(() => markCompleted(habit.id, date));
}

function onUndo(habit, completion) {
  return write(async () => {
    if (await confirmUndo(habit, completion)) await undoCompletion(habit.id, completion.date);
  });
}

async function moveDay(step) {
  if (sheetDate === null || busy) return;
  const today = todayStr();
  const habits = await listHabits();
  const first = earliestStart(habits);
  const next = addDays(sheetDate, step);
  if (next > today || first === null || next < first) return;
  sheetDate = next;
  showSheetError('');
  await renderSheet();
}

export async function openLogSheet() {
  const sheet = el('day-sheet');
  if (sheet.open) return;
  sheetDate = todayStr();
  showSheetError('');
  await renderSheet();
  sheet.showModal();
}

// ---------- Start-up ----------

export function initLogSheet() {
  el('day-prev').addEventListener('click', () => moveDay(-1).catch((err) => console.error(err)));
  el('day-next').addEventListener('click', () => moveDay(1).catch((err) => console.error(err)));
  el('day-close').addEventListener('click', () => el('day-sheet').close());
  el('day-sheet').addEventListener('close', () => {
    sheetDate = null;
  });

  // Today may have changed while the app was away.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') renderSheet().catch((err) => console.error(err));
  });
}

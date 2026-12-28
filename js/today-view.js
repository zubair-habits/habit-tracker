// The Today tab (docs/modules/module-7.md): one card per habit scheduled today.
// The round button on a card marks it done, or undoes it after a question. Other days
// and new extras are marked in the log sheet (+).
// Names are always written with textContent, never as HTML.
import { refreshAbout } from './about.js';
import { dayEntries, formatClock, formatDeviation } from './calendar-logic.js';
import { confirmUndo, dataChanged } from './calendar-view.js';
import { completionsBetween, markCompleted, undoCompletion } from './completions.js';
import { parseDateStr, todayStr } from './dates.js';
import { listHabits } from './habits.js';
import { IS_DEMO } from './mode.js';
import { onViewShown } from './views.js';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const el = (id) => document.getElementById(id);
let renderCount = 0;
let shownDate = null; // the day the cards were drawn for
let busy = false;

function span(className, text) {
  const s = document.createElement('span');
  s.className = className;
  s.textContent = text;
  return s;
}

function showError(message) {
  el('today-error').textContent = message;
  el('today-error').hidden = !message;
}

// Marks or undoes, then redraws. If midnight has passed since the cards were drawn,
// the tap only brings up the new day, so it can never land on the wrong date.
async function onCheck(habit, completion) {
  if (busy) return;
  busy = true;
  showError('');
  const date = shownDate;
  try {
    if (date === todayStr()) {
      if (!completion) await markCompleted(habit.id, date);
      else if (await confirmUndo(habit, completion)) await undoCompletion(habit.id, date);
    }
  } catch (err) {
    console.error(err);
    showError(err.message || 'Could not save.');
  } finally {
    busy = false;
  }
  dataChanged(); // redraws Today
  refreshAbout().catch((err) => console.error(err));
}

function checkButton(habit, completion) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'today-check';
  button.setAttribute('aria-label', completion ? `Undo ${habit.name}` : `Mark ${habit.name} completed`);
  if (completion) button.dataset.done = '';
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.5l4 4 8-9"/></svg>';
  button.addEventListener('click', () => onCheck(habit, completion));
  return button;
}

function card({ habit, completion, setTime }) {
  const li = document.createElement('li');
  li.className = 'today-card';
  li.style.setProperty('--hc', habit.colour);

  const text = document.createElement('div');
  text.className = 'today-text';
  text.append(span('habit-name', habit.name), span('today-time', setTime ? `Set time ${setTime}` : ''));

  let status;
  if (completion) {
    const parts = [`Done ${formatClock(completion.completedAt)}`, formatDeviation(completion.deviationMin)];
    if (completion.late) parts.push('Late');
    status = span('today-status today-done', parts.join(' · '));
  } else {
    status = span('today-status', 'Not done yet');
  }
  text.append(status);
  li.append(text, checkButton(habit, completion));
  return li;
}

// The date number on the Today tab icon.
function renderTabDate(today) {
  el('tab-today-date').textContent = Number(today.slice(8));
}

// The card for newcomers: only in the real app, and only while it holds no habits at all.
function renderWelcome(habits) {
  const onHomeScreen = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  el('welcome').hidden = IS_DEMO || habits.length > 0;
  el('welcome-install').hidden = onHomeScreen;
}

export async function renderToday() {
  const render = ++renderCount;
  const today = todayStr();
  const [habits, completions] = await Promise.all([listHabits(), completionsBetween(today, today)]);
  if (render !== renderCount) return;

  const date = parseDateStr(today);
  renderTabDate(today);
  renderWelcome(habits);
  el('today-weekday').textContent = WEEKDAYS[date.getDay()];
  el('today-date').textContent = `${date.getDate()} ${MONTHS[date.getMonth()]}`;

  shownDate = today;
  const { scheduled, extras } = dayEntries(habits, completions, today, today);
  const count = el('today-count');
  count.textContent = `${scheduled.filter((e) => e.completion).length} of ${scheduled.length} done`;
  count.hidden = scheduled.length === 0;
  const note = el('today-note');
  if (habits.every((h) => h.status !== 'active')) note.textContent = 'Add a habit from the Habits tab.';
  else if (scheduled.length === 0) note.textContent = 'Nothing scheduled today.';
  note.hidden = scheduled.length > 0;
  el('today-list').replaceChildren(...scheduled.map(card));
  el('today-extras').hidden = extras.length === 0;
  el('today-extras-list').replaceChildren(...extras.map(card));
}

export async function initTodayView() {
  const redraw = () => renderToday().catch((err) => console.error(err));
  onViewShown((view) => {
    if (view !== 'main') return;
    showError('');
    redraw();
  });
  document.addEventListener('ht-data-changed', redraw);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') redraw();
  });
  await renderToday();
}

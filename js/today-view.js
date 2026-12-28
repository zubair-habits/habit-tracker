// The Today tab (docs/modules/module-7.md): one card per habit scheduled today.
// Nothing here is tappable; marking happens in the log sheet (+).
// Names are always written with textContent, never as HTML.
import { dayEntries, formatClock, formatDeviation } from './calendar-logic.js';
import { completionsBetween } from './completions.js';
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

function span(className, text) {
  const s = document.createElement('span');
  s.className = className;
  s.textContent = text;
  return s;
}

function card({ habit, completion, setTime }) {
  const li = document.createElement('li');
  li.className = 'today-card';
  li.style.setProperty('--hc', habit.colour);

  const top = document.createElement('div');
  top.className = 'today-top';
  top.append(span('habit-name', habit.name), span('today-time', setTime ?? ''));

  let status;
  if (completion) {
    const parts = [`Done ${formatClock(completion.completedAt)}`, formatDeviation(completion.deviationMin)];
    if (completion.late) parts.push('Late');
    status = span('today-status today-done', parts.join(' · '));
  } else {
    status = span('today-status', 'Not done yet');
  }
  li.append(top, status);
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

  const { scheduled } = dayEntries(habits, completions, today, today);
  const note = el('today-note');
  if (habits.every((h) => h.status !== 'active')) note.textContent = 'Add a habit from the Habits tab.';
  else if (scheduled.length === 0) note.textContent = 'Nothing scheduled today.';
  note.hidden = scheduled.length > 0;
  el('today-list').replaceChildren(...scheduled.map(card));
}

export async function initTodayView() {
  const redraw = () => renderToday().catch((err) => console.error(err));
  onViewShown((view) => {
    if (view === 'main') redraw();
  });
  document.addEventListener('ht-data-changed', redraw);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') redraw();
  });
  await renderToday();
}

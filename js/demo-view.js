// The Demo bar and the walkthrough (docs/modules/module-8.md, section 2).
// Runs only in the demo.
import { db } from './db.js';
import { todayStr } from './dates.js';
import { READ_ID } from './demo-data.js';
import { FEEDBACK_URL } from './mode.js';
import { navigate } from './views.js';

const STEP_KEY = 'ht-demo-step';
const CLOSED = 'closed';
const LOG_DONE = 'Done. The card now shows the time you did it.';

const STEPS = [
  { view: 'main', target: '#today-list', text: "These are today's habits, with the time set for each one." },
  {
    view: 'main',
    target: null, // styles.css outlines the circle, because Today redraws its cards
    text: 'Tap the circle on Read 20 pages. The app records the time and how early or late you were. Use + for other days.',
  },
  { view: 'habits', target: '#add-habit', text: 'Tap the + beside Habits to add one. Pick its days and set a time.' },
  { view: 'progress', target: '#progress-chart', text: 'Each ring is a day. A fuller ring means more habits done.' },
  {
    view: 'settings',
    target: '#backup-card',
    text: 'Your habits stay on this device. In the real app, this is where you back them up.',
  },
];
const LOG_STEP = 1;
const END = STEPS.length; // the closing card

const el = (id) => document.getElementById(id);
let step = 0;

function readStep() {
  try {
    const saved = sessionStorage.getItem(STEP_KEY);
    if (saved === CLOSED) return CLOSED;
    const number = Number(saved);
    return Number.isInteger(number) && number >= 0 && number <= END ? number : 0;
  } catch (err) {
    return 0; // Not fatal: the walkthrough starts again after a reload.
  }
}

function saveStep() {
  try {
    sessionStorage.setItem(STEP_KEY, String(step));
  } catch (err) {
    // As above.
  }
}

function outline(selector) {
  document.querySelector('.tour-target')?.classList.remove('tour-target');
  if (!selector) return;
  const target = document.querySelector(selector);
  target.classList.add('tour-target');
  target.scrollIntoView({ block: 'nearest' });
}

async function showLogText() {
  const row = await db.completions.get([READ_ID, todayStr()]);
  if (step === LOG_STEP) el('tour-text').textContent = row ? LOG_DONE : STEPS[LOG_STEP].text;
}

function show(next) {
  step = next;
  saveStep();
  const open = step !== CLOSED;
  const atEnd = step === END;
  el('tour').hidden = !open;
  document.body.classList.toggle('touring', open);
  document.body.classList.toggle('tour-log', step === LOG_STEP);
  el('tour-count').hidden = atEnd;
  el('tour-steps').hidden = atEnd;
  el('tour-end').hidden = !atEnd;

  if (!open || atEnd) {
    outline(null);
    el('tour-text').textContent = 'Want to keep using it? Your own copy starts empty.';
    return;
  }
  const { view, target, text } = STEPS[step];
  el('tour-count').textContent = `${step + 1} of ${STEPS.length}`;
  el('tour-text').textContent = text;
  el('tour-back').disabled = step === 0;
  navigate(view);
  outline(target);
  if (step === LOG_STEP) showLogText().catch((err) => console.error(err));
}

export function initDemoView() {
  el('demo-bar').hidden = false;

  for (const link of document.querySelectorAll('[data-feedback]')) {
    link.hidden = !FEEDBACK_URL;
    if (FEEDBACK_URL) link.href = FEEDBACK_URL;
  }

  // js/backup.js refuses Backup and Restore in the demo as well.
  for (const button of document.querySelectorAll('#backup-card button')) button.disabled = true;
  el('backup-last').textContent = 'Switched off in the demo.';

  el('tour-next').addEventListener('click', () => show(step + 1));
  el('tour-back').addEventListener('click', () => show(step - 1));
  el('tour-skip').addEventListener('click', () => show(CLOSED));
  el('tour-explore').addEventListener('click', () => show(CLOSED));
  document.addEventListener('ht-data-changed', () => {
    if (step === LOG_STEP) showLogText().catch((err) => console.error(err));
  });

  show(readStep());
}

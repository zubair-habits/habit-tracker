// The Progress tab (docs/modules/module-7.md): Week, Month and Year with arrows,
// a chart drawn as SVG, three tiles, a row per habit and the longest missed run.
// Names are always written with textContent, never as HTML.
import { countsLine, lateLine, percentLine, streakLine, timingLine } from './analysis-logic.js';
import { monthGrid } from './calendar-logic.js';
import { completionsBetween } from './completions.js';
import { parseDateStr, todayStr } from './dates.js';
import { listHabits } from './habits.js';
import {
  dateSpan, dayFractions, minOffset, missedRunText, PERIODS, periodSummary, progressModel, shadeStep,
} from './progress-logic.js';
import { onViewShown } from './views.js';

const NS = 'http://www.w3.org/2000/svg';
const MONTH_LETTERS = 'JFMAMJJASOND';

const el = (id) => document.getElementById(id);
const state = { kind: 'month', offset: 0 };
let renderCount = 0;
let lastData = null;

function svg(tag, attrs = {}, text = null) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text !== null) node.textContent = text;
  return node;
}

function chartRoot(width, height, label) {
  const root = svg('svg', { viewBox: `0 0 ${width} ${height}`, class: 'chart', role: 'img', 'aria-label': label });
  return root;
}

// ---------- Charts ----------

function weekChart(days, today) {
  const root = chartRoot(350, 150, 'Share of each day’s habits done, Monday to Sunday');
  const barW = 26;
  const step = 350 / 7;
  const top = 8;
  const height = 110;
  days.forEach((day, i) => {
    const x = i * step + (step - barW) / 2;
    if (day.date > today) {
      root.append(svg('rect', { x: x + 0.75, y: top + 0.75, width: barW - 1.5, height: height - 1.5, rx: 6, class: 'c-future' }));
    } else {
      root.append(svg('rect', { x, y: top, width: barW, height, rx: 6, class: 'c-track' }));
      const f = day.fraction ?? 0;
      if (f > 0) root.append(svg('rect', { x, y: top + height * (1 - f), width: barW, height: height * f, rx: 6, class: 'c-fill' }));
    }
    root.append(svg('text', {
      x: x + barW / 2, y: top + height + 22, 'text-anchor': 'middle',
      class: day.date === today ? 'c-label c-today' : 'c-label',
    }, 'MTWTFSS'[i]));
  });
  return root;
}

function monthChart(from, days, today) {
  const [year, month] = from.split('-').map(Number);
  const weeks = monthGrid(year, month);
  const byDate = new Map(days.map((d) => [d.date, d]));
  const cw = 50;
  const ch = 46;
  const root = chartRoot(350, 22 + weeks.length * ch, 'Each day as a ring that fills with the share of habits done');
  'MTWTFSS'.split('').forEach((letter, i) => {
    root.append(svg('text', { x: i * cw + cw / 2, y: 12, 'text-anchor': 'middle', class: 'c-label' }, letter));
  });
  const r = 16;
  const circ = 2 * Math.PI * r;
  weeks.forEach((week, row) => week.forEach((date, col) => {
    if (date === null) return;
    const cx = col * cw + cw / 2;
    const cy = 22 + row * ch + ch / 2;
    const future = date > today;
    root.append(svg('circle', { cx, cy, r, class: future ? 'c-ring-future' : 'c-ring-track' }));
    const f = byDate.get(date)?.fraction ?? 0;
    if (!future && f > 0) {
      root.append(svg('circle', {
        cx, cy, r, class: 'c-ring-fill',
        'stroke-dasharray': `${circ * f} ${circ}`,
        transform: `rotate(-90 ${cx} ${cy})`,
      }));
    }
    const cls = future ? 'c-num c-num-future' : date === today ? 'c-num c-today' : 'c-num';
    root.append(svg('text', { x: cx, y: cy + 4.5, 'text-anchor': 'middle', class: cls }, String(parseDateStr(date).getDate())));
  }));
  return root;
}

function yearChart(year, days, today) {
  const byDate = new Map(days.map((d) => [d.date, d]));
  const size = 8.6;
  const gap = 1.6;
  const left = 16;
  const rowH = 14;
  const root = chartRoot(350, 12 * rowH + 26, 'Each day of the year shaded by the share of habits done');
  for (let m = 0; m < 12; m++) {
    const y = m * rowH;
    root.append(svg('text', { x: 6, y: y + 8.5, 'text-anchor': 'middle', class: 'c-label c-small' }, MONTH_LETTERS[m]));
    const daysInMonth = new Date(year, m + 1, 0).getDate();
    for (let d = 1; d <= daysInMonth; d++) {
      const date = `${year}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const x = left + (d - 1) * (size + gap);
      const attrs = { x, y, width: size, height: size + 1, rx: 2 };
      if (date > today) attrs.class = 'c-future';
      else attrs.class = `c-shade-${shadeStep(byDate.get(date)?.fraction ?? null)}`;
      root.append(svg('rect', attrs));
    }
  }
  const ky = 12 * rowH + 10;
  root.append(svg('text', { x: left, y: ky + 8, class: 'c-label c-small' }, 'Less'));
  [0, 1, 2, 3].forEach((step, i) => {
    root.append(svg('rect', { x: left + 28 + i * 12, y: ky, width: size, height: size + 1, rx: 2, class: `c-shade-${step}` }));
  });
  root.append(svg('text', { x: left + 80, y: ky + 8, class: 'c-label c-small' }, 'More'));
  return root;
}

function sparkline(points) {
  const root = svg('svg', { viewBox: '0 0 56 16', class: 'spark', 'aria-hidden': 'true' });
  if (points.length < 2) return root;
  const max = Math.max(...points, 1);
  const coords = points.map((p, i) => `${(2 + (i * 52) / (points.length - 1)).toFixed(1)},${(14 - (p / max) * 12).toFixed(1)}`);
  root.append(svg('polyline', { points: coords.join(' '), class: 'spark-line' }));
  return root;
}

// ---------- Rows, tiles and the missed-run card ----------

function dot(colour) {
  const d = document.createElement('span');
  d.className = 'dot';
  d.style.setProperty('--hc', colour);
  return d;
}

function text(tag, className, value) {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = value;
  return node;
}

function habitRow(row) {
  const li = document.createElement('li');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = row.habit.status === 'discontinued' ? 'progress-row is-discontinued' : 'progress-row';
  button.append(
    dot(row.habit.colour),
    text('span', 'habit-name', row.habit.name),
    sparkline(row.trend),
    text('span', 'habit-percent', row.percent === null ? '–' : `${row.percent}%`),
  );
  button.addEventListener('click', () => openRowSheet(row.habit));
  li.append(button);
  return li;
}

function missedRow(row) {
  const li = document.createElement('li');
  li.className = 'missed-row';
  const name = text('span', 'habit-name', row.habit.name);
  const run = row.missedRun;
  const when = text('span', 'missed-when', run.length >= 2 ? dateSpan(run.start, run.end) : '');
  const value = text('span', run.length >= 2 ? 'missed-value is-missed' : 'missed-value', missedRunText(run));
  li.append(dot(row.habit.colour), name, when, value);
  return li;
}

function openRowSheet(habit) {
  if (!lastData) return;
  const { completions, model, today } = lastData;
  const summary = periodSummary(habit, completions, model.from, model.to, today);
  el('progress-sheet-title').textContent = `${habit.name} · ${model.title}`;
  const lines = [percentLine(summary), countsLine(summary), timingLine(summary.timing), lateLine(summary.lateTiming), streakLine(summary)]
    .filter(Boolean)
    .map((line) => text('p', 'sheet-line', line));
  el('progress-sheet-body').replaceChildren(...lines);
  el('progress-sheet').showModal();
}

// ---------- Drawing ----------

async function render() {
  const run = ++renderCount;
  const today = todayStr();
  const habits = await listHabits();
  const lowest = minOffset(state.kind, habits, today);
  if (state.offset < lowest) state.offset = lowest;
  // All completions: the streak and the habit sheet look back past the period.
  const completions = await completionsBetween('0000-01-01', today);
  if (run !== renderCount) return;

  const model = progressModel(habits, completions, state.kind, state.offset, today);
  lastData = { completions, model, today };

  for (const button of el('progress-ranges').children) {
    button.setAttribute('aria-pressed', String(button.dataset.kind === state.kind));
  }
  el('progress-title').textContent = model.title;
  el('progress-prev').disabled = state.offset <= lowest;
  el('progress-next').disabled = state.offset >= 0;

  const empty = habits.length === 0;
  el('progress-empty').hidden = !empty;
  el('progress-content').hidden = empty;
  if (empty) return;

  const days = dayFractions(habits, completions, model.from, model.to);
  let chart;
  if (state.kind === 'week') chart = weekChart(days, today);
  else if (state.kind === 'month') chart = monthChart(model.from, days, today);
  else chart = yearChart(Number(model.from.slice(0, 4)), days, today);
  el('progress-chart').replaceChildren(chart);

  el('tile-done').textContent = model.donePercent === null ? '–' : `${model.donePercent}%`;
  el('tile-streak').textContent = model.streak;
  el('tile-late').textContent = model.late;

  const hasRows = model.rows.length > 0;
  el('progress-none').hidden = hasRows;
  el('progress-rows').hidden = !hasRows;
  el('progress-missed').hidden = !hasRows;
  el('progress-rows').replaceChildren(...model.rows.map(habitRow));
  el('progress-missed-list').replaceChildren(...model.rows.map(missedRow));
}

function redraw() {
  render().catch((err) => console.error(err));
}

export function initProgressView() {
  el('progress-ranges').replaceChildren(...PERIODS.map(({ key, label }) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.kind = key;
    button.textContent = label;
    button.addEventListener('click', () => {
      state.kind = key;
      state.offset = 0;
      redraw();
    });
    return button;
  }));
  el('progress-prev').addEventListener('click', () => {
    state.offset -= 1;
    redraw();
  });
  el('progress-next').addEventListener('click', () => {
    if (state.offset < 0) state.offset += 1;
    redraw();
  });
  el('progress-sheet-close').addEventListener('click', () => el('progress-sheet').close());

  // Opening Progress from the tab bar starts again on the current month.
  const show = (view) => {
    if (view !== 'progress') return;
    state.kind = 'month';
    state.offset = 0;
    redraw();
  };
  onViewShown(show);

  // The app may have opened directly at #progress, before this listener existed.
  if (!document.querySelector('[data-view="progress"]').hidden) show('progress');

  document.addEventListener('ht-data-changed', () => {
    if (!el('progress-content').closest('[data-view]').hidden) redraw();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && !document.querySelector('[data-view="progress"]').hidden) redraw();
  });
}

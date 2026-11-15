// Bottom tab bar and view switching: Today ("main"), Habits, Progress, Settings.
// Opening a view other than Today adds a browser history entry, so the
// Android back button returns to Today. Back on Today leaves the app as normal.
// An old address such as "#analysis" or "#export" opens Today.

const VIEWS = ['main', 'habits', 'progress', 'settings'];
const listeners = [];
let current = null;

// Register a function to run whenever a view is shown: fn(viewName).
export function onViewShown(fn) {
  listeners.push(fn);
}

function show(name) {
  current = VIEWS.includes(name) ? name : 'main';
  for (const section of document.querySelectorAll('[data-view]')) {
    section.hidden = section.dataset.view !== current;
  }
  for (const item of document.querySelectorAll('#tab-bar [data-go]')) {
    if (item.dataset.go === current) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  }
  window.scrollTo(0, 0);
  for (const fn of listeners) fn(current);
}

// Address without the "#view" part; keeps "?debug=1".
function baseUrl() {
  return location.pathname + location.search;
}

export function navigate(name) {
  if (name === current) return;
  if (name === 'main') {
    // The entry below every non-Main view is always Main, so step back to it.
    history.back();
    return;
  }
  // From Main: add an entry. From another view: replace it, so one press of
  // back always returns to Main.
  const state = { view: name };
  if (current === 'main') history.pushState(state, '', `#${name}`);
  else history.replaceState(state, '', `#${name}`);
  show(name);
}

function initTabs() {
  document.getElementById('tab-bar').addEventListener('click', (event) => {
    const item = event.target.closest('[data-go]');
    if (item) navigate(item.dataset.go);
  });
}

export function initViews() {
  initTabs();

  // Entries this app created carry { view }. An entry without it (the address
  // was changed by hand to "#settings") falls back to the part after "#".
  window.addEventListener('popstate', (event) => {
    show(event.state && event.state.view ? event.state.view : location.hash.slice(1) || 'main');
  });

  const fromHash = location.hash.slice(1);
  const state = history.state;

  if (state && VIEWS.includes(state.view) && state.view === (fromHash || 'main')) {
    // Reload of an entry this app already set up: keep the history as it is.
    show(state.view);
  } else if (VIEWS.includes(fromHash) && fromHash !== 'main') {
    // Opened directly at "#settings" etc.: put Main underneath so back returns to it.
    history.replaceState({ view: 'main' }, '', baseUrl());
    history.pushState({ view: fromHash }, '', `#${fromHash}`);
    show(fromHash);
  } else {
    history.replaceState({ view: 'main' }, '', baseUrl());
    show('main');
  }
}

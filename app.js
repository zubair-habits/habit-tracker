// Entry file: starts the database, the views, the theme, and the service worker.
import { openDb } from './js/db.js';
import { initViews, onViewShown } from './js/views.js';
import { initTheme } from './js/theme.js';
import { refreshAbout } from './js/about.js';
import { initHabitsView } from './js/habits-view.js';
import { initLogSheet, openLogSheet } from './js/calendar-view.js';
import { initTodayView } from './js/today-view.js';
import { initBackupView } from './js/backup-view.js';
import { initProgressView } from './js/progress-view.js';
import { initYearView } from './js/year-view.js';
import { IS_DEMO } from './js/mode.js';

// On-screen debug console, only when the address ends in ?debug=1.
if (location.search === '?debug=1') {
  const script = document.createElement('script');
  script.src = './vendor/eruda.js';
  script.onload = () => window.eruda.init();
  document.head.appendChild(script);
}

// Service worker and update banner (CLAUDE.md section 6).
async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;

  const banner = document.getElementById('update-banner');
  const hadController = Boolean(navigator.serviceWorker.controller);

  function showBanner(worker) {
    banner.hidden = false;
    banner.onclick = () => {
      banner.disabled = true;
      worker.postMessage('SKIP_WAITING');
    };
  }

  // Reload once when the new version takes over. Skipped on the very first
  // install, when there was no previous version to replace.
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    location.reload();
  });

  const reg = await navigator.serviceWorker.register('./sw.js', {
    type: 'module',
    updateViaCache: 'none',
  });

  if (reg.waiting && navigator.serviceWorker.controller) showBanner(reg.waiting);

  reg.addEventListener('updatefound', () => {
    const worker = reg.installing;
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed' && navigator.serviceWorker.controller) showBanner(worker);
    });
  });

  // Check for a new version whenever the app comes back to the screen.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') reg.update().catch(() => {});
  });
}

document.getElementById('start-reload').addEventListener('click', () => location.reload());

registerServiceWorker().catch((err) => console.error('Service worker registration failed:', err));

initViews();

try {
  await openDb();
  if (IS_DEMO) await (await import('./js/demo.js')).prepareDemo();
  await initTheme(refreshAbout);
  await refreshAbout();
  await initHabitsView();
  initLogSheet();
  document.getElementById('tab-log').addEventListener('click', () => {
    openLogSheet().catch((err) => console.error(err));
  });
  await initTodayView();
  await initBackupView();
  initProgressView();
  initYearView();
  if (IS_DEMO) (await import('./js/demo-view.js')).initDemoView();
  onViewShown((view) => {
    if (view === 'settings') refreshAbout().catch((err) => console.error(err));
  });
} catch (err) {
  console.error('The app failed to start:', err);
  document.getElementById('start-error').hidden = false;
}

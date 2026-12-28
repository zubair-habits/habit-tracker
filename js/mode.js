// Real app or demo (docs/modules/module-8.md). The demo is on only when the address
// contains ?demo=1. Everything that must be kept apart is decided here, once.
// js/theme-boot.js is a classic script, so it repeats the demo check and theme keys.
export const IS_DEMO = new URLSearchParams(location.search).get('demo') === '1';

// Never change the real name, 'habit-tracker' (CLAUDE.md sections 6 and 10).
export const DB_NAME = IS_DEMO ? 'habit-tracker-demo' : 'habit-tracker';
export const THEME_CACHE_KEY = IS_DEMO ? 'ht-demo-theme' : 'ht-theme';

// Added to the start of the names of files saved from the demo.
export const FILE_PREFIX = IS_DEMO ? 'demo-' : '';

// The Google Form people answer. If this is empty, the feedback links are hidden.
export const FEEDBACK_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSfRRxNI_VvB8_z4sk2ZmLy_9LgWEK2mxGYCYc6lKq235GuxaA/viewform';

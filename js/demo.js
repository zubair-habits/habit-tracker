// Fills the demo database (docs/modules/module-8.md). Runs only in the demo.
// This is the third code path allowed to delete data (CLAUDE.md section 6), and only
// in the demo database: assertDemoDatabase stops it anywhere else.
import { db } from './db.js';
import { todayStr } from './dates.js';
import { assertDemoDatabase, buildDemoData } from './demo-data.js';

const BUILT_ON = 'demoBuiltOn';

// Rebuilds the example habits on a new day. On the same day it changes nothing.
export async function prepareDemo() {
  assertDemoDatabase(db.name);
  const today = todayStr();
  await db.transaction('rw', db.habits, db.completions, db.settings, async () => {
    const built = await db.settings.get(BUILT_ON);
    if (built?.value === today) return;
    const { habits, completions } = buildDemoData(today, Date.now());
    await Promise.all([db.habits.clear(), db.completions.clear()]);
    await db.habits.bulkAdd(habits);
    await db.completions.bulkAdd(completions);
    await db.settings.put({ key: BUILT_ON, value: today });
  });
}

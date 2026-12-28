// Checks the service worker's offline list (APP_FILES in sw.js). Node only, because it
// reads the folder:  node tests/check-app-files.mjs
// Fails if a listed file is missing, or if a file the app loads is not listed.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(join(root, file), 'utf8');
const problems = [];

const block = read('sw.js').match(/const APP_FILES = \[([\s\S]*?)\];/)[1];
const listed = new Set([...block.matchAll(/'\.\/([^']*)'/g)].map((m) => m[1]).filter(Boolean));
for (const file of listed) {
  if (!existsSync(join(root, file))) problems.push(`${file} is in APP_FILES but does not exist.`);
}

// Start from the page, then follow every import and quoted ./vendor/ address.
const manifest = JSON.parse(read('manifest.webmanifest'));
const queue = ['index.html', ...manifest.icons.map((icon) => normalize(icon.src))];
for (const m of read('index.html').matchAll(/(?:src|href)="\.\/([^"?#]+)"/g)) queue.push(m[1]);

const needed = new Set();
while (queue.length > 0) {
  const file = queue.pop();
  if (needed.has(file)) continue;
  needed.add(file);
  if (!listed.has(file)) problems.push(`${file} is used by the app but is not in APP_FILES, so it would not work offline.`);
  if (!file.endsWith('.js') || file.startsWith('vendor/') || !existsSync(join(root, file))) continue;
  const code = read(file);
  for (const m of code.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)'(\.[^']+)'/g)) {
    queue.push(normalize(join(dirname(file), m[1])));
  }
  for (const m of code.matchAll(/'\.\/(vendor\/[^']+)'/g)) queue.push(m[1]);
}

for (const problem of problems) console.error(problem);
console.log(`${listed.size} files listed, ${needed.size} used, ${problems.length} problems`);
if (problems.length > 0) process.exitCode = 1;

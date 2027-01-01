// Writes app/precache.json and the version in app/sw.js: npm run precache
// The version changes with every file, so browsers install a complete new offline copy.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const APP = fileURLToPath(new URL('../app', import.meta.url));

/** All files of the app as relative paths with forward slashes, sorted. */
export const appFiles = () =>
  readdirSync(APP, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(APP, join(entry.parentPath, entry.name)).replaceAll(sep, '/'))
    .sort();

/** The manual is only online (decision 0095). */
const isOffline = (/** @type {string} */ file) => file !== 'sw.js' && file !== 'precache.json' && !file.startsWith('handbuch/');

/** What precache.json and the version must be. */
export function expectedPrecache() {
  const files = appFiles().filter(isOffline);
  const hash = createHash('sha256');
  for (const file of files) hash.update(`${file}\0`).update(readFileSync(join(APP, file)));
  return { files, version: hash.digest('hex').slice(0, 12) };
}

export const VERSION_LINE = /^const VERSION = '([^']*)';/m;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { files, version } = expectedPrecache();
  writeFileSync(join(APP, 'precache.json'), `${JSON.stringify(files, null, 2)}\n`);
  const worker = readFileSync(join(APP, 'sw.js'), 'utf8');
  writeFileSync(join(APP, 'sw.js'), worker.replace(VERSION_LINE, `const VERSION = '${version}';`));
}

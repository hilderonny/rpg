// Pictures of the manual, made by really doing what its pages say: node tools/manual.mjs [page …], without names all pages.
// Needs Playwright with Chromium, which is no dependency of this repository. See docs/architecture/manual.md
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PAGES as TUTORIALS } from './manual-pages.mjs';
import { createReader } from './manual-reader.mjs';
import { REFERENCE } from './manual-reference.mjs';

const PAGES = { ...TUTORIALS, ...REFERENCE };
const PORT = 8123;
/** Pages in work at the same time. More would make the test runs stutter. */
const AT_ONCE = 4;
const ADDRESS = `http://localhost:${PORT}/`;
const PICTURES = fileURLToPath(new URL('../app/handbuch/bilder', import.meta.url));

/** Finds Playwright beside the repository or installed globally (NODE_PATH). */
function loadPlaywright() {
  try {
    return createRequire(import.meta.url)('playwright');
  } catch {
    console.error('Playwright is missing. Install it outside the repository (npm install -g playwright, npx playwright install chromium) and set NODE_PATH to the result of: npm root -g');
    process.exit(1);
  }
}

/** Each page begins in a fresh profile. @param {string} name */
async function perform(name) {
  const context = await browser.newContext({
    serviceWorkers: 'block', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: 'de-DE',
  });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  try {
    await PAGES[name](createReader(page, { address: ADDRESS, pathOf: (number) => join(PICTURES, `${name}-${number}.png`) }));
    if (errors.length) throw new Error(errors.join('\n'));
    console.log(`${name}: ok`);
  } catch (error) {
    process.exitCode = 1;
    const path = join(tmpdir(), `manual-${name}.png`);
    await page.screenshot({ path }).catch(() => {});
    console.error(`${name}: ${error.stack}\nThe screen then: ${path}`);
  }
  await context.close();
}

const names = process.argv.slice(2);
const unknown = names.filter((name) => !(name in PAGES));
if (unknown.length) {
  console.error(`Unknown page: ${unknown.join(', ')}. There are: ${Object.keys(PAGES).join(', ')}`);
  process.exit(1);
}
const { chromium } = loadPlaywright();

const server = spawn(process.execPath, [fileURLToPath(new URL('serve.mjs', import.meta.url)), String(PORT)], { stdio: ['ignore', 'pipe', 'inherit'] });
let browser;
try {
  await new Promise((resolve, reject) => {
    server.stdout.once('data', resolve);
    server.once('exit', () => reject(new Error(`The server did not start, is port ${PORT} in use?`)));
  });
  mkdirSync(PICTURES, { recursive: true });
  browser = await chromium.launch();
  const waiting = names.length ? [...names] : Object.keys(PAGES);
  const work = async () => {
    for (let name = waiting.shift(); name; name = waiting.shift()) await perform(name);
  };
  await Promise.all(Array.from({ length: AT_ONCE }, work));
} catch (error) {
  process.exitCode = 1;
  console.error(error);
} finally {
  await browser?.close();
  server.kill();
}

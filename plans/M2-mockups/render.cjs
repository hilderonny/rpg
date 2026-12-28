// Renders the mockups: node plans/M2-mockups/render.cjs [screen …] (needs Playwright). They use styles and art of the app.
const { chromium } = require('playwright');
const { createServer } = require('node:http');
const { readFile } = require('node:fs/promises');
const { extname, join } = require('node:path');

const SCREENS = ['welt', 'begehbarkeit', 'auswahl', 'neu', 'ebene', 'motiv', 'testlauf', 'handy'];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const root = join(__dirname, '../..');

(async () => {
  const server = createServer(async (request, response) => {
    try {
      const path = new URL(request.url, 'http://localhost').pathname;
      response.setHeader('content-type', TYPES[extname(path)] ?? 'application/octet-stream');
      response.end(await readFile(join(root, path)));
    } catch {
      response.writeHead(404).end();
    }
  }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const browser = await chromium.launch();
  for (const name of process.argv.length > 2 ? process.argv.slice(2) : SCREENS) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    page.on('pageerror', (error) => console.error(name, error));
    await page.goto(`http://127.0.0.1:${server.address().port}/plans/M2-mockups/mockup.html#${name}`);
    await page.waitForFunction(() => document.title === 'ready');
    await page.screenshot({ path: join(__dirname, `${name}.png`) });
    await page.close();
  }
  await browser.close();
  server.close();
})();

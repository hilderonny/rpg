// Renders the mockups: node plans/M1-mockups/render.cjs (needs Playwright)
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  for (const name of ['spiele-tag', 'spiele-nacht', 'editor-tag', 'editor-nacht', 'motiv-nacht', 'neu-tag']) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    page.on('pageerror', (error) => console.error(name, error));
    await page.goto(`file://${__dirname}/mockup.html#${name}`);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${__dirname}/${name}.png` });
    await page.close();
  }
  await browser.close();
})();

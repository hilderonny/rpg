// Pictures of the sample page, made by really doing the tutorial: npm start in the repository, then node render.cjs
const { chromium } = require('playwright');
const { join } = require('node:path');
const OUT = join(__dirname, 'handbuch', 'bilder');
require('node:fs').mkdirSync(OUT, { recursive: true }); // the pictures are not in the repository, seite.png shows them
(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  page.on('pageerror', (e) => console.error(String(e)));
  const button = (name) => page.getByRole('button', { name, exact: true }).filter({ visible: true });
  /** marks: [locator, number][] ; area: locator or clip */
  async function shoot(name, area, marks = []) {
    await page.waitForTimeout(250);
    for (const [target, number] of marks) {
      const box = await target.boundingBox();
      await page.evaluate(({ box, number }) => {
        const mark = document.createElement('b');
        mark.className = 'mock-mark';
        mark.textContent = number;
        mark.style.cssText = `position:fixed;z-index:99;left:${box.x + box.width - 14}px;top:${box.y - 16}px;width:32px;height:32px;display:grid;place-items:center;background:#ef4b3c;color:#fff;font:400 24px/1 Pixel;box-shadow:0 -3px 0 #262a52,0 3px 0 #262a52,-3px 0 0 #262a52,3px 0 0 #262a52`;
        (document.querySelector('dialog[open]') ?? document.body).append(mark);
      }, { box, number });
    }
    const path = join(OUT, `${name}.png`);
    if (area.screenshot) await area.screenshot({ path }); else await page.screenshot({ path, clip: area });
    await page.evaluate(() => document.querySelectorAll('.mock-mark').forEach((m) => m.remove()));
  }
  await page.goto('http://localhost:8080/#/spiel/beispielspiel');
  await page.waitForTimeout(1000);

  await button('Objekte').first().click();
  await button('Neues Objekt').click();
  await page.fill('dialog input', 'Wegweiser');
  await button('Anlegen').click();
  await shoot('1-objekt', { x: 0, y: 0, width: 1440, height: 700 }, [[button('Objekte').first(), 1], [button('Neues Objekt'), 2], [button('Bild wählen'), 3]]);

  await button('Bild wählen').click();
  await button('Gegenstände').last().click();
  const sign = page.locator('dialog .tile-button').nth(13);
  await shoot('2-bild', page.locator('dialog .dialog-panel'), [[sign, 1]]);
  await sign.click();

  await page.locator('.supply .is-when').click();
  await page.locator('.supply .is-say').click();
  const lines = page.locator('.logic textarea');
  await lines.nth(0).fill('Norden: das alte Haus');
  await lines.nth(1).fill('Osten: der tiefe See');
  await lines.nth(1).blur();
  const bench = await page.locator('.thing-editor .bench').boundingBox();
  const strip = await page.locator('.thing-editor .strip').boundingBox();
  await shoot('3-logik', { x: bench.x - 8, y: bench.y - 8, width: bench.width + 16, height: strip.y + strip.height - bench.y + 16 },
    [[page.locator('.supply .is-when'), 1], [page.locator('.supply .is-say'), 2], [page.locator('.logic .text-lines'), 3]]);

  await button('Welten').click();
  await page.waitForTimeout(400);
  await button('Objekte').last().click();
  await page.waitForTimeout(200);
  const entry = page.locator('.objects .object', { hasText: 'Wegweiser' });
  await entry.scrollIntoViewIfNeeded();
  await entry.click();
  const at = { x: 510, y: 435 }; // the cell to the right of the flag
  await page.mouse.click(at.x, at.y);
  await page.mouse.move(700, 30);
  const spot = { boundingBox: async () => ({ x: at.x - 16, y: at.y - 16, width: 32, height: 32 }) };
  await shoot('4-welt', { x: 256, y: 88, width: 1184, height: 812 }, [[button('Objekte').nth(2), 1], [entry, 2], [spot, 3]]);

  await button('Testen').click();
  await page.waitForTimeout(700);
  for (const key of ['ArrowRight', 'Space']) { await page.keyboard.press(key, { delay: 60 }); await page.waitForTimeout(450); }
  await shoot('5-spiel', { x: 0, y: 0, width: 1440, height: 900 });
  // Idea for the way to the manual from the editor
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  await page.evaluate(() => { const b = [...document.querySelectorAll('.bar .button')].find((e) => e.textContent === 'Exportieren'); const h = b.cloneNode(); h.textContent = '?'; h.title = 'Handbuch'; [...document.querySelectorAll('.bar .button')].at(-1).after(h); });
  await page.screenshot({ path: join(__dirname, 'editor-hilfe.png'), clip: { x: 0, y: 0, width: 1440, height: 420 } });
  await browser.close();
})();

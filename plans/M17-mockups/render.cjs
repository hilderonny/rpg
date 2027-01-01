// Mockups on top of the running app: npm start in the repository, then node render.cjs
const { chromium } = require('playwright');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const URL0 = 'http://127.0.0.1:8080/';
async function open(browser, options, hash) {
  const context = await browser.newContext({ serviceWorkers: 'block', deviceScaleFactor: 2, ...options });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.error(String(e)));
  await page.route('**/mock-buttons.js', (r) => r.fulfill({ contentType: 'text/javascript', body: readFileSync(join(__dirname, 'buttons.js'), 'utf8') }));
  await page.route('**/domain/example.js', async (r) => {
    const body = (await (await r.fetch()).text())
      .replace("import { cut, paint }", "import { buttons } from '/mock-buttons.js';\nimport { cut, paint }")
      .replace('id: SWIMMERS_ID, name:', "id: 'tasten', name: 'Tasten', usage: 'world', tileWidth: SIZE, tileHeight: SIZE, tiles: buttons.map(({ pixels }, i) => ({ id: `taste-${i}`, pixels })) },\n{ id: SWIMMERS_ID, name:");
    await r.fulfill({ contentType: 'text/javascript', body });
  });
  await page.goto(URL0 + hash);
  await page.waitForTimeout(1200);
  await page.evaluate(async () => {
    const { buttons } = await import('/mock-buttons.js');
    const { DEFAULT_PALETTE, toRgba } = await import('/domain/palette.js');
    window.tile = (at, size) => {
      const c = document.createElement('canvas'); c.width = c.height = 16;
      const g = c.getContext('2d'), d = g.createImageData(16, 16);
      buttons[at].pixels.forEach((s, i) => d.data.set(toRgba(DEFAULT_PALETTE[s]), i * 4));
      g.putImageData(d, 0, 0);
      c.style.cssText = `display:block;width:${size}px;height:${size}px;image-rendering:pixelated`;
      return c;
    };
    window.cross = (host, size, gap, wrap) => {
      host.style.cssText += `;display:grid;grid-template:repeat(3,${size}px)/repeat(3,${size}px);gap:${gap}px;width:max-content`;
      [[0, 2, 1], [1, 1, 2], [2, 3, 2], [3, 2, 3]].forEach(([at, col, row]) => {
        const e = wrap(at, size); e.style.gridColumn = col; e.style.gridRow = row; host.append(e);
      });
    };
    window.field = (at, size) => {
      const b = document.createElement('button'); b.className = 'frame-field' + (at === 0 ? ' on' : '');
      b.style.width = b.style.height = size + 'px'; b.append(tile(at, size)); return b;
    };
  });
  return page;
}
async function editor(browser, name, isSwitch) {
  const page = await open(browser, { viewport: { width: 1440, height: 900 } }, '#/spiel/beispielspiel');
  await page.getByRole('button', { name: 'Design', exact: true }).click();
  await page.waitForTimeout(400);
  await page.locator('.design-editor').getByRole('button', { name: 'Tasten', exact: true }).click();
  await page.waitForTimeout(300);
  await page.evaluate((isSwitch) => {
    const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
    const panel = document.querySelector('.frame-panel');
    if (isSwitch) {
      panel.replaceChildren(
        el('<div class="row" style="gap:10px;margin-bottom:22px"><button class="button" style="margin:0">Dialoge</button><button class="button gold" style="margin:0">Tasten</button></div>'),
        el('<h3>Tasten</h3>'));
      const c = el('<div style="margin:16px auto"></div>'); cross(c, 72, 10, field); panel.append(c);
      const row = el('<div style="display:flex;justify-content:center;gap:34px;margin:18px 0 12px"></div>');
      for (const [at, n] of [[4, 'A'], [5, 'Tasche']]) { const d = el(`<div style="display:grid;justify-items:center;gap:8px"><span class="muted">${n}</span></div>`); d.prepend(field(at, 72)); row.append(d); }
      panel.append(row, el('<p class="muted" style="margin:0">Taste anklicken, dann unten ein Tile wählen. Leer: wie bisher.</p>'));
      document.querySelector('.design-editor .side').style.visibility = 'hidden';
    } else {
      panel.querySelectorAll('.nine .frame-field').forEach((f) => { f.classList.remove('on'); f.style.width = f.style.height = '56px'; f.firstElementChild.style.width = f.firstElementChild.style.height = '56px'; });
      panel.querySelector('.nine').style.cssText = 'grid-template-columns:repeat(3,56px);gap:8px;margin:12px auto';
      panel.querySelector('p').remove(); panel.querySelector('.button').style.marginTop = '4px';
      panel.append(el('<h3 style="margin-top:22px">Tasten</h3>'));
      const row = el('<div style="display:flex;align-items:center;justify-content:center;gap:24px;margin-top:12px"></div>');
      const c = el('<div></div>'); cross(c, 48, 8, field); row.append(c);
      const s = el('<div style="display:grid;gap:14px"></div>'); s.append(field(4, 48), field(5, 48)); row.append(s); panel.append(row);
    }
    const view = document.querySelector('.design-view'); view.querySelector('.speech').remove();
    const pad = el('<div style="position:absolute;left:24px;bottom:24px"></div>'); cross(pad, 64, 0, tile);
    const a = el('<div style="position:absolute;right:28px;bottom:56px"></div>'); a.append(tile(4, 80));
    const bag = el('<div style="position:absolute;left:18px;top:18px"></div>'); bag.append(tile(5, 64));
    view.append(pad, a, bag);
    console.log(document.querySelector('.design-editor').lastElementChild.outerHTML.slice(0, 2500));
  }, isSwitch);
  // Mark the first tile as chosen
  await page.evaluate(() => {
    const strip = [...document.querySelectorAll('.design-editor canvas')].filter((c) => !c.closest('.frame-panel, .design-view'));
    const b = strip[0]?.closest('button'); if (b) { b.classList.add('on'); }
  });
  await page.mouse.move(700, 120);
  await page.screenshot({ path: join(__dirname, `${name}.png`) });
  await page.context().close();
}
async function phone(browser, name, own) {
  const page = await open(browser, { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }, '#/spielen/beispielspiel');
  if (own) await page.evaluate(() => {
    const pad = document.querySelector('.pad'); pad.replaceChildren(); cross(pad, 64, 0, tile);
    pad.children[2].style.filter = 'brightness(1.35)'; pad.children[2].style.transform = 'translateY(4px)';
    const a = document.querySelector('.speak'); a.replaceChildren(tile(4, 80)); a.style.cssText = 'background:none;box-shadow:none;width:80px;height:80px';
    const bag = document.querySelectorAll('.game-buttons button')[1]; bag.replaceChildren(tile(5, 48)); bag.style.cssText = 'background:none;box-shadow:none;padding:0;min-height:0';
  });
  await page.screenshot({ path: join(__dirname, `${name}.png`) });
  await page.context().close();
}
(async () => {
  const browser = await chromium.launch();
  await editor(browser, 'a-umschalter', true);
  await editor(browser, 'b-alles-auf-einer-seite', false);
  await phone(browser, 'handy-bisher', false);
  await phone(browser, 'handy-eigene-tasten', true);
  await browser.close();
})();

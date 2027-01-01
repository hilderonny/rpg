// Mockups on top of the running app: npm start, then node plans/M19-mockups/render.cjs
const { chromium } = require('playwright');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const file = (name) => readFileSync(join(__dirname, name));
const SOUNDS = ['Knopf', 'Tür', 'Sprung', 'Fundstück', 'Schritt', 'Platschen'];
const SONGS = ['Wiesenweg', 'Tropfsteinhöhle', 'Abends im Dorf'];

async function open(browser, options, hash) {
  const context = await browser.newContext({ serviceWorkers: 'block', deviceScaleFactor: 2, viewport: { width: 1440, height: 900 }, ...options });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.error(String(e)));
  await page.route('**/mock-midi.js', (r) => r.fulfill({ contentType: 'text/javascript', body: file('midi.js') }));
  await page.route('**/mock.mid', (r) => r.fulfill({ contentType: 'audio/midi', body: file('musik/wiesenweg.mid') }));
  await page.goto('http://127.0.0.1:8080/' + hash);
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    window.el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
    const px = (rows, color) => `<svg width="${rows[0].length * 2}" height="${rows.length * 2}" viewBox="0 0 ${rows[0].length} ${rows.length}" shape-rendering="crispEdges" fill="${color || 'currentColor'}">${rows.flatMap((r, y) => [...r].map((c, x) => (c === '#' ? `<rect x="${x}" y="${y}" width="1" height="1"/>` : ''))).join('')}</svg>`;
    window.SPEAKER = px(['.....#......', '....##...#..', '..####....#.', '######..#..#', '######...#.#', '######...#.#', '######..#..#', '..####....#.', '....##...#..', '.....#......']);
    window.NOTE = px(['....########', '....########', '....#......#', '....#......#', '....#......#', '....#......#', '.####...####', '#####..#####', '#####..#####', '.###....###.']);
    window.PLAY = px(['##......', '####....', '######..', '########', '########', '######..', '####....', '##......']);
    const tabs = document.querySelector('.tabs');
    if (tabs) { const t = el('<button class="button" type="button" data-sounds>Klänge</button>'); tabs.insertBefore(t, tabs.children[4]); [...tabs.children].forEach((b) => { b.style.paddingInline = '9px'; }); }
  });
  return page;
}
async function shot(page, name) { await page.mouse.move(700, 92); await page.screenshot({ path: join(__dirname, name + '.png') }); await page.context().close(); }

async function area(browser, name, isSong) {
  const page = await open(browser, {}, '#/spiel/beispielspiel');
  await page.evaluate(async ({ SOUNDS, SONGS, isSong }) => {
    const tabs = document.querySelector('.tabs');
    [...tabs.children].forEach((b) => b.classList.toggle('gold', 'sounds' in b.dataset));
    const entry = (n, on, icon) => `<div class="entry layer ${on ? 'on' : ''}"><button class="entry-button"><span class="sign" style="display:grid;place-items:center">${icon}</span><span class="entry-name">${n}</span></button>${on ? '<span style="padding:0 9px;font-weight:900">⋮</span>' : ''}</div>`;
    const plus = '<span style="font:400 26px/0.6 Pixel;margin-right:8px">+</span>';
    const slider = (n, v, hint) => `<label style="display:grid;grid-template-columns:110px minmax(0,1fr) 150px;align-items:center;gap:20px"><span>${n}</span><span style="position:relative;height:22px;box-shadow:0 0 0 3px var(--ink);background:linear-gradient(90deg,var(--line) ${v}%,var(--panel-deep) ${v}%)"><span style="position:absolute;left:calc(${v}% - 11px);top:-6px;width:22px;height:34px;background:var(--gold);box-shadow:inset 0 0 0 3px var(--ink),inset 0 -7px 0 var(--gold-deep)"></span></span><span class="muted">${hint}</span></label>`;
    const name = (n) => `<label style="flex:1"><h3>Name</h3><input class="field" value="${n}"></label>`;
    const play = `<button class="button gold" style="align-self:end;margin-bottom:5px">${PLAY}<span style="margin-left:10px">Anhören</span></button>`;
    const room = [...document.querySelectorAll('.editor-room')].find((r) => r.offsetParent);
    const middle = isSong
      ? `<div style="display:flex;gap:26px">${name('Wiesenweg')}${play}</div><canvas style="width:100%;height:300px;box-shadow:0 0 0 3px var(--ink);flex:none"></canvas>
         ${slider('Lautstärke', 70, '70 %')}<p class="muted" style="margin:0">0:25 Minuten, 3 KB. Läuft im Spiel in Schleife.</p>`
      : `<div style="display:flex;gap:26px">${name('Tür')}${play}</div><canvas style="width:100%;height:150px;box-shadow:0 0 0 3px var(--ink);flex:none"></canvas>
         <div style="display:grid;gap:24px">${slider('Tonhöhe', 15, 'tief bis hoch')}${slider('Länge', 27, '0,35 Sekunden')}${slider('Gleiten', 65, 'fällt oder steigt')}${slider('Rauschen', 50, 'Ton oder Geräusch')}${slider('Lautstärke', 80, '80 %')}</div>`;
    const strip = isSong ? '' : `<section class="panel" style="grid-area:strip;margin:4px;padding:16px 20px"><div style="display:flex;justify-content:space-between"><h3>Vorlagen</h3><span class="muted">Anklicken ersetzt die Einstellungen</span></div><div style="display:flex;flex-wrap:wrap;gap:10px 4px;margin-top:10px">${['Knopf', 'Tür', 'Sprung', 'Fundstück', 'Schritt', 'Platschen', 'Portal', 'Fehler', 'Glocke', 'Zufall'].map((n) => `<button class="button ${n === 'Tür' ? 'gold' : ''}">${n}</button>`).join('')}</div></section>`;
    room.innerHTML = `<div class="editor world-editor" style="grid-template:'tilesets bench' minmax(0,1fr) ${isSong ? '' : "'tilesets strip' 160px"} / 226px minmax(0,1fr)">
      <nav class="panel tilesets"><h3>Geräusche</h3>${SOUNDS.map((n) => entry(n, !isSong && n === 'Tür', SPEAKER)).join('')}<button class="button">${plus}Neues Geräusch</button>
      <h3>Musik</h3>${SONGS.map((n) => entry(n, isSong && n === 'Wiesenweg', NOTE)).join('')}<button class="button">${plus}MIDI importieren</button></nav>
      <section class="panel item-panel">${middle}</section>${strip}</div>`;
    const c = room.querySelector('canvas'), r = c.getBoundingClientRect(), w = (c.width = r.width * 2), h = (c.height = r.height * 2), g = c.getContext('2d');
    g.fillStyle = '#262a52'; g.fillRect(0, 0, w, h);
    if (isSong) {
      const { readMidi } = await import('/mock-midi.js');
      const song = readMidi(new Uint8Array(await (await fetch('/mock.mid')).arrayBuffer())), s = (w - 32) / 12.7, colors = ['#ffc64a', '#7fd0ff', '#ef6b5c'];
      for (const n of song.notes) { const drum = n.channel === 9; g.fillStyle = drum ? '#8fe08a' : colors[n.channel]; g.fillRect(16 + n.at * s, drum ? h - 40 : h - 60 - ((n.pitch - 28) / 60) * (h - 80), drum ? 12 : n.length * s - 4, 14); }
      g.fillStyle = '#fff'; g.fillRect(16 + 4.2 * s, 0, 5, h);
    } else {
      g.fillStyle = '#ffc64a'; let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let x = 16; x < w - 16; x += 12) { const t = x / w, a = (1 - t) ** 0.7 * (h / 2 - 16) * (0.35 + 0.65 * rnd()); g.fillRect(x, h / 2 - a, 8, a * 2); }
    }
  }, { SOUNDS, SONGS, isSong });
  await shot(page, name);
}
async function logic(browser) {
  const page = await open(browser, {}, '#/spiel/beispielspiel');
  await page.getByRole('button', { name: 'Objekte', exact: true }).first().click();
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const room = [...document.querySelectorAll('.editor-room')].find((r) => r.offsetParent);
    const slot = (icon, n) => `<span style="display:inline-flex;align-items:center;gap:8px;padding:4px 8px;background:#fff;color:var(--ink);box-shadow:0 0 0 2px var(--ink);margin:0 4px">${icon}${n} ▾</span>`;
    const block = (w, icon, n) => `<div class="block is-play" style="--color:#8a4fbf;--color:#b0468f"><div class="block-line"><span>${w}</span>${slot(icon, n)}</div></div>`;
    const lists = room.querySelectorAll('.block.is-if > .block-list');
    lists[0].prepend(el(block('Spiele Geräusch', SPEAKER, 'Tür')));
    const supply = room.querySelector('.supply');
    supply.append(el('<button class="block" style="--color:#0f7f9c">Spiele Geräusch …</button>'), el('<button class="block" style="--color:#0f7f9c">Spiele Musik …</button>'));
    lists[0].firstElementChild.style.setProperty('--color', '#0f7f9c');
  });
  await shot(page, 'logik');
}
async function world(browser) {
  const page = await open(browser, {}, '#/spiel/beispielspiel');
  await page.evaluate(() => {
    const room = [...document.querySelectorAll('.editor-room')].find((r) => r.offsetParent);
    room.querySelector('.side').append(el(`<section><h3>Musik dieser Welt</h3><div style="display:inline-flex;align-items:center;gap:10px;margin:8px 3px;padding:8px 10px;background:#fff;box-shadow:0 0 0 2px var(--ink)">${NOTE}Wiesenweg ▾</div><p class="muted">Läuft, solange die Spielfigur hier ist.</p></section>`));
  });
  await shot(page, 'welt');
}
async function play(browser) {
  const page = await open(browser, { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }, '#/spielen/beispielspiel');
  await page.evaluate(() => { const row = document.querySelector('.game-buttons'); const b = el(`<button class="button" style="display:grid;place-items:center;width:46px;height:46px;padding:0 0 4px">${SPEAKER}</button>`); row.append(b); });
  await shot(page, 'spiel');
}
(async () => {
  const browser = await chromium.launch();
  await Promise.all([area(browser, 'geraeusch', false), area(browser, 'musik', true), logic(browser), world(browser), play(browser)]);
  await browser.close();
})();

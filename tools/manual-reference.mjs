// The steps of the reference pages and the examples of the manual, like tools/manual-pages.mjs.
import assert from 'node:assert/strict';

/** @typedef {import('./manual-reader.mjs').Reader} Reader */

/** The flag of the example game stands on 6, 8. What an example places goes around it, where the cells are free. */
const BESIDE = /** @type {const} */ ([7, 8]);

/** Starts again in the example game as it was. @param {Reader} r */
async function fresh(r) {
  await r.page.goto(`${r.address}#/`); // a running game stores its progress now
  await r.page.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.open('hilderonny-rpg');
    request.onerror = reject;
    request.onsuccess = () => {
      const transaction = request.result.transaction('saves', 'readwrite');
      transaction.objectStore('saves').clear();
      transaction.oncomplete = () => resolve(request.result.close());
    };
  }));
  await r.page.reload();
  await r.openExample();
}
/** A new character that always looks down, with an empty logic. @param {Reader} r @param {string} name @param {number} tile in „Dorfbewohner“ */
async function newCharacter(r, name, tile) {
  await r.openArea('Figuren');
  await r.button('Neue Figur').click();
  await r.enterName(name);
  await r.button('Dorfbewohner', r.strip()).click();
  await r.tile(tile).click();
  await r.view('Logik').click();
}
/** @param {Reader} r @param {import('./manual-reader.mjs').Locator} move */
async function setFields(r, move, count) {
  await r.slot(move, 'Felder').fill(String(count));
  await r.slot(move, 'Felder').press('Enter');
  await r.slot(move, 'Millisekunden').fill(String(count * 250)); // the time is for the whole way
  await r.slot(move, 'Millisekunden').press('Enter');
}
/** Places things around the flag and starts the test run. @param {Reader} r @param {boolean} isCharacter @param {[string, ...number[]][]} things name, column, row */
async function placeAndTest(r, isCharacter, things) {
  await r.openArea('Welten');
  await r.view('Objekte').click();
  if (isCharacter) await r.button('Figuren', r.strip()).click();
  for (const [name, x, y] of things) await r.place(name, await r.cellBox(x, y));
  await r.test();
}

/** A character whose tiles have this width, in a tileset of its own. @param {Reader} r @param {string} name @param {number} width @param {number} color of the clothes */
async function wideCharacter(r, name, width, color) {
  await r.openArea('Tilesets');
  await r.button('Neues Tileset').click();
  await r.dialog().locator('#tileset-name').fill(name);
  await r.button('Figuren', r.dialog()).click();
  await r.button('Eigene Größe', r.dialog()).click();
  await r.dialog().getByLabel('Breite', { exact: true }).fill(String(width));
  await r.button('Anlegen', r.dialog()).click();
  await r.tool('Rechteck').click();
  for (const [slot, from, to] of /** @type {[number, number, number][]} */ ([[10, 6, 11], [21, 12, 19], [color, 20, 31]])) {
    await r.color(slot).click();
    await r.paint([[0, from], [width - 1, to]]);
  }
  await r.color(1).click();
  await r.paint([[width / 2 - 6, 14], [width / 2 - 5, 17]]);
  await r.paint([[width / 2 + 4, 14], [width / 2 + 5, 17]]);
  await r.openArea('Figuren');
  await r.button('Neue Figur').click();
  await r.enterName(name);
  await r.button(name, r.strip()).click();
  await r.tile(1).click();
}

/** @type {Record<string, (reader: Reader) => Promise<void>>} */
export const REFERENCE = {
  async logik(r) {
    await r.openExample();
    await r.newThing('Beispiel');
    await r.setPicture('Gegenstände', 7);
    await r.newProperty('offen');
    const triggers = ['angesprochen', 'angestoßen', 'betreten', 'verlassen', 'Immer wieder', '„offen“ sich ändert'];
    for (const trigger of triggers) {
      await r.supply('when').click();
      await r.choose(r.block('when'), 'Auslöser', trigger);
    }
    await r.shootLogic(triggers.map((trigger, at) => [r.slot(r.block('when', at), 'Auslöser'), at + 1, 'right']));

    await r.newThing('Alle Blöcke');
    await r.setPicture('Gegenstände', 7);
    await r.newProperty('offen');
    for (const kind of ['when', 'if', 'set', 'give', 'say', 'ask', 'move', 'admit', 'wait', 'goto', 'sound', 'music']) await r.supply(kind).click();
    const at = (kind) => r.logic().locator(`.is-when > .block-list > .is-${kind}`);
    await r.choose(at('if'), 'Eigenschaft', 'offen');
    await r.choose(at('set'), 'Eigenschaft', 'offen');
    await r.choose(at('give'), 'Gegenstand', 'Apfel');
    await r.write(at('say'), 'Die Tür ist verschlossen.', 'Wer hat den Schlüssel?');
    await r.write(at('ask'), 'Möchtest du', 'anklopfen?');
    await r.choose(at('move'), 'Richtung', 'nach rechts');
    await setFields(r, at('move'), 3);
    await at('goto').getByTitle('Welt und Feld wählen').click();
    await r.clickOn(await r.goalBox('Quellental', 7, 6, 28, 26));
    await r.choose(at('goto'), 'Richtung', 'nach oben');
    await r.choose(at('sound'), 'Geräusch', 'Tür');
    await r.choose(at('music'), 'Musik', 'Wiesenweg');
    await r.page.setViewportSize({ width: 1440, height: 1800 });
    await r.pointAway();
    for (const kind of ['if', 'set', 'give', 'say', 'ask', 'move', 'admit', 'wait', 'goto', 'sound', 'music']) await r.shoot(await r.around([at(kind)], 3));
  },

  async tilesets(r) {
    await r.openExample();
    await r.openArea('Tilesets');
    await r.tile(19).click();
    for (let count = 1; count < 4; count++) await r.button('Ein Tile mehr').click();
    await r.pointAway();
    await r.shoot(r.AREAS.screen, [
      [r.button('Neues Tileset'), 1], [r.tool('Stift'), 2], [r.canvas(), 3], [r.button('Tile spiegeln'), 4, 'left'],
      [r.button('Ändern'), 5, 'above'], [r.page.locator('.scene').filter({ visible: true }), 6, 'inside'], [r.button('Ein Tile mehr'), 7], [r.button('Duplizieren', r.strip()), 8],
    ]);
  },

  async welten(r) {
    await r.openExample();
    await r.layer('Boden').click();
    await r.tile(10).click();
    for (let count = 1; count < 4; count++) await r.button('Ein Tile mehr').click();
    await r.pointAway();
    await r.shoot(r.AREAS.screen, [
      [r.button('Neue Welt'), 1], [r.button('Ebene', r.page.locator('.tilesets')), 2], [r.view('Tiles'), 3, 'below'], [r.button('Vergrößern'), 4, 'below'],
      [r.button('Andere Ebenen abblenden'), 5, 'below'], [r.tile(10), 6], [r.button('Ein Tile mehr'), 7], [r.button('Fahne setzen'), 8, 'right'],
    ]);
    await r.layer('Wolken').click();
    await r.button('Mehr zu Wolken').click();
    await r.page.getByRole('menuitem', { name: 'Bearbeiten' }).or(r.button('Bearbeiten')).click();
    await r.shoot(r.dialog().locator('.dialog-panel'));
  },

  async objekte(r) {
    await r.openExample();
    await r.openArea('Objekte');
    await r.shoot(r.AREAS.screen, [
      [r.button('Neues Objekt'), 1], [r.page.locator('.picture-button').first(), 2, 'right'], [r.button('Ein Tile mehr'), 3], [r.button('+ Eigenschaft'), 4, 'right'],
      [r.block('when', 0), 5, 'inside'], [r.supply('give'), 6],
    ]);
    await r.openArea('Welten');
    await r.view('Objekte').click();
    await r.place('Tür', await r.cellBox(...BESIDE));
    await r.button('Blöcke').click();
    await r.supply('when').click();
    await r.supply('say').click();
    await r.write(r.block('say'), 'Hier wohnt niemand mehr.');
    const side = r.page.locator('.side').filter({ visible: true });
    await r.button('Zurück zur Vorlage').scrollIntoViewIfNeeded();
    await r.page.setViewportSize({ width: 1440, height: 1300 });
    await r.pointAway();
    await r.shoot(side, [
      [side.getByLabel('Name', { exact: true }), 1, 'inside'], [r.property('offen'), 2, 'left'], [r.block('when'), 3, 'inside'], [r.button('Zurück zur Vorlage'), 4, 'right'],
    ]);
  },

  async figuren(r) {
    await r.openExample();
    await r.openArea('Figuren');
    await r.shoot(r.AREAS.screen, [
      [r.button('Neue Figur'), 1], [r.view('Logik'), 2], [r.button('+ Aussehen'), 3, 'right'], [r.page.locator('.look.up'), 4], [r.tile(5), 5],
      [r.button('Ein Tile mehr'), 6], [r.page.locator('.pace input[type=number]'), 7], [r.page.locator('.pace .check'), 8],
    ]);
    await wideCharacter(r, 'Breit 24', 24, 50);
    await wideCharacter(r, 'Breit 32', 32, 27);
    const SIZE = /** @type {const} */ ([11, 4]);
    await r.openArea('Welten');
    await r.button('Neue Welt').click();
    await r.dialog().locator('#world-name').fill('Vergleich');
    await r.dialog().getByLabel('Breite').first().fill(String(SIZE[0]));
    await r.dialog().getByLabel('Höhe').first().fill(String(SIZE[1]));
    await r.button('Anlegen', r.dialog()).click();
    await r.layer('Boden').click();
    await r.tile(1).click();
    await r.fillCells(0, 0, SIZE[0] - 1, SIZE[1] - 1, ...SIZE);
    await r.view('Objekte').click();
    await r.button('Figuren', r.strip()).click();
    const columns = [2, 5, 8];
    for (const [at, name] of ['Kind', 'Breit 24', 'Breit 32'].entries()) await r.place(name, await r.cellBox(columns[at], 2, ...SIZE));
    await r.view('Tiles').click(); // no frames around them
    await r.pointAway();
    await r.settle();
    const spots = await Promise.all(columns.map((x) => r.cellBox(x, 2, ...SIZE)));
    await r.shoot({ x: spots[0].x - 64, y: spots[0].y - 64, width: 352, height: 128 }, spots.map((spot, at) => [spot, at + 1, 'below']));
  },

  async gegenstaende(r) {
    await r.openExample();
    await r.openArea('Gegenstände');
    await r.shoot(r.AREAS.screen, [
      [r.button('Neuer Gegenstand'), 1], [r.tile(3), 2], [r.page.getByLabel('Zeile 1', { exact: true }).filter({ visible: true }), 3],
      [r.page.locator('.grants label').filter({ hasText: 'hat Licht' }).locator('input'), 4, 'left'], [r.amount(), 5, 'above'],
    ]);
    for (const [item, count] of [['Schlüssel', 1], ['Apfel', 3], ['Laterne', 1]]) {
      await r.listed(String(item)).click();
      await r.amount().fill(String(count));
      await r.amount().press('Enter');
    }
    await r.test();
    await r.press('bag');
    await r.expectText('Laterne');
    await r.shoot(r.AREAS.screen);
  },

  async klaenge(r) {
    await r.openExample();
    await r.openArea('Klänge');
    await r.listed('Tür').click();
    await r.shoot(r.AREAS.screen, [
      [r.button('Neues Geräusch'), 1], [r.button('Tür', r.page.locator('.presets')), 2], [r.page.getByRole('slider', { name: 'Gleiten' }), 3, 'above'], [r.button('Anhören'), 4, 'below'],
    ]);
    await r.listed('Wiesenweg').click();
    await r.shoot(r.AREAS.screen, [
      [r.button('MIDI importieren'), 1], [r.page.locator('.sound-picture'), 2, 'inside'], [r.button('Anhören'), 3, 'below'], [r.page.getByRole('slider', { name: 'Lautstärke' }), 4, 'below'],
    ]);
    for (const [name, steps, key] of /** @type {const} */ ([['Anfang des Bereichs', 16, 'ArrowRight'], ['Ende des Bereichs', 16, 'ArrowLeft']])) {
      for (let count = 0; count < steps; count++) await r.page.getByRole('slider', { name }).press(key);
    }
    await r.pointAway();
    await r.page.evaluate(() => /** @type {HTMLElement} */ (document.activeElement)?.blur());
    const panel = /** @type {import('./manual-reader.mjs').Box} */ (await r.page.locator('.sound-editor .item-panel').boundingBox());
    await r.shoot({ ...panel, height: 670 }, [[r.page.getByRole('slider', { name: 'Anfang des Bereichs' }), 1, 'left'], [r.button('Ganzes Stück'), 2, 'right']]);
  },

  async design(r) {
    await r.openExample();
    await r.openArea('Design');
    const frame = r.page.locator('.frame-panel');
    await r.shoot(r.AREAS.screen, [
      [r.button('Dialoge', frame), 1], [r.page.getByRole('button', { name: 'Ecke', exact: false }).first(), 2, 'inside'], [r.tile(1), 3], [r.button('Standardrahmen'), 4, 'right'],
      [r.page.locator('.side').filter({ visible: true }).locator('button').first(), 5], [r.button('Rund'), 6], [r.page.locator('.design-view'), 7, 'inside'],
    ]);
    await r.button('Tasten', frame).click();
    await r.shoot(r.AREAS.screen, [[r.button('Tasten', frame), 1], [frame.locator('[aria-pressed]').nth(2), 2], [r.tile(1), 3], [r.button('Leer', r.strip()), 4, 'below']]);
  },

  async 'testen-und-sichern'(r) {
    await r.openExample();
    await r.test();
    await r.button('Begehbarkeit zeigen').click();
    await r.shoot(r.AREAS.screen, [[r.button('‹ Editor'), 1, 'below'], [r.button('Tasche'), 2, 'below'], [r.button('Begehbarkeit zeigen'), 3, 'below'], [r.button('Merken'), 4, 'below'], [r.button('Merkpunkte'), 5, 'below'], [r.button('Von vorn'), 6, 'below']]);
    await r.button('Begehbarkeit zeigen').click();
    await r.press('left', 'left');
    await r.button('Merken').click();
    await r.press('left');
    await r.button('Von vorn').click();
    await r.button('Merkpunkte (2)').click();
    await r.button('Zurückholen', r.dialog()).nth(1).waitFor();
    await r.shoot(r.dialog().locator('.dialog-panel'));
    await r.button('Zurückholen', r.dialog()).nth(1).click();

    await r.page.goto(`${r.address}#/`);
    const more = async (entry) => {
      await r.button('Mehr zu Beispielspiel').click();
      await r.page.getByText(entry, { exact: true }).filter({ visible: true }).click();
    };
    const [download] = await Promise.all([r.page.waitForEvent('download'), more('Exportieren')]);
    assert.match(download.suggestedFilename(), /Beispielspiel\.rpg\.json$/);
    const [chooser] = await Promise.all([r.page.waitForEvent('filechooser'), r.button('Spiel importieren').click()]);
    await chooser.setFiles(await download.path());
    await r.button('Als Kopie', r.dialog()).waitFor();
    await r.shoot(r.dialog().locator('.dialog-panel'));
    await r.button('Abbrechen', r.dialog()).click();

    // The phone has a browser of its own
    const phone = await /** @type {import('playwright').Browser} */ (r.page.context().browser()).newContext({
      serviceWorkers: 'block', viewport: { width: 780, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'de-DE',
    });
    const page = await phone.newPage();
    await page.goto(`${r.address}#/`);
    await page.getByRole('link', { name: 'Spielen' }).click();
    await page.locator('.game .pad').waitFor();
    await page.waitForTimeout(1000);
    await r.shoot({ x: 0, y: 0, width: 780, height: 390 }, [[page.locator('.pad'), 1, 'right'], [page.locator('.speak'), 2, 'left'], [page.locator('.game-buttons button').last(), 3, 'below']], page);
    await phone.close();
  },

  async 'beispiele-figuren'(r) {
    r.page.on('dialog', (question) => question.accept()); // leaves without saving

    await r.openExample();
    await newCharacter(r, 'Katrin', 46);
    await r.supply('when').click();
    await r.choose(r.block('when'), 'Auslöser', 'Immer wieder');
    await r.supply('move').click();
    await r.choose(r.block('move'), 'Richtung', 'zufällig');
    await r.supply('wait').click();
    await r.shootLogic();
    await placeAndTest(r, true, [['Katrin', ...BESIDE]]);
    await r.expectChange(...BESIDE, undefined, 1); // she may have left at once

    await fresh(r);
    await newCharacter(r, 'Wache', 30);
    await r.supply('when').click();
    await r.choose(r.block('when'), 'Auslöser', 'Immer wieder');
    for (const direction of ['nach rechts', 'nach links']) {
      await r.supply('move').click();
      await r.choose(r.block('move'), 'Richtung', direction);
      await setFields(r, r.block('move'), 2);
      await r.supply('wait').click();
    }
    await r.shootLogic();
    await placeAndTest(r, true, [['Wache', ...BESIDE]]);
    await r.expectChange(9, 8);

    await fresh(r);
    await newCharacter(r, 'Begleiterin', 46);
    await r.supply('when').click();
    await r.choose(r.block('when'), 'Auslöser', 'Immer wieder');
    await r.supply('move').click();
    await r.choose(r.block('move'), 'Richtung', 'zur Spielfigur');
    await r.shootLogic();
    await placeAndTest(r, true, [['Begleiterin', 9, 8]]);
    await r.expectChange(...BESIDE, () => r.press('left', 'left')); // she stood there and comes along
  },

  async 'beispiele-objekte'(r) {
    r.page.on('dialog', (question) => question.accept()); // leaves without saving

    await r.openExample();
    await r.newThing('Felsbrocken');
    await r.setPicture('Dorf und Wald', 14);
    await r.supply('when').click();
    await r.choose(r.block('when'), 'Auslöser', 'angestoßen');
    await r.supply('move').click();
    await r.choose(r.block('move'), 'Wer', 'Dieses');
    await r.choose(r.block('move'), 'Richtung', 'in Blickrichtung');
    await r.shootLogic();
    await placeAndTest(r, false, [['Felsbrocken', ...BESIDE]]);
    await r.expectChange(...BESIDE, () => r.press('right'));

    await fresh(r);
    await r.newThing('Absprung');
    await r.setPicture('Gegenstände', 16);
    await r.property('begehbar').selectOption({ label: 'ja' });
    await r.supply('when').click();
    await r.choose(r.block('when'), 'Auslöser', 'betreten');
    await r.supply('move').click();
    await r.choose(r.block('move'), 'Richtung', 'nach unten');
    await r.shootLogic();
    await placeAndTest(r, false, [['Absprung', 6, 9]]);
    await r.press('down', 'down', 'right', 'speak');
    await r.expectText('Vorsicht, Klippe!');

    await fresh(r);
    await r.newThing('Altes Schild');
    await r.setPicture('Gegenstände', 13);
    await r.newProperty('gelesen');
    await r.supply('when').click();
    await r.supply('if').click();
    await r.choose(r.block('if'), 'Eigenschaft', 'gelesen');
    await r.drag('say', r.inside(r.block('if'), 0));
    await r.write(r.block('say'), 'Da steht immer noch dasselbe.');
    await r.drag('say', r.inside(r.block('if'), 1));
    await r.write(r.block('say'), 'Zum Schatz: drei Schritte', 'nach Norden, dann graben.');
    await r.drag('set', r.inside(r.block('if'), 1));
    await r.choose(r.block('set'), 'Eigenschaft', 'gelesen');
    await r.shootLogic();
    await placeAndTest(r, false, [['Altes Schild', ...BESIDE]]);
    await r.press('right', 'speak');
    await r.expectText('Zum Schatz');
    await r.press('speak', 'speak');
    await r.expectText('immer noch dasselbe');

    await fresh(r);
    await r.newThing('Tor');
    await r.setPicture('Gegenstände', 7);
    await r.newThing('Großer Hebel');
    await r.setPicture('Gegenstände', 11);
    await r.supply('when').click();
    for (const _ of [1, 2, 3]) await r.supply('set').click();
    await r.choose(r.block('set', 0), 'Eigenschaft', 'Bild');
    await r.pictureSlot(r.block('set', 0)).click();
    await r.choosePicture('Gegenstände', 12);
    await r.choose(r.block('set', 1), 'Wer', 'Alle Tor');
    await r.choose(r.block('set', 1), 'Eigenschaft', 'Bild');
    await r.pictureSlot(r.block('set', 1)).click();
    await r.choosePicture('Gegenstände', 8);
    await r.choose(r.block('set', 2), 'Wer', 'Alle Tor');
    await r.choose(r.block('set', 2), 'Eigenschaft', 'begehbar');
    await r.shootLogic();
    await placeAndTest(r, false, [['Tor', ...BESIDE], ['Tor', 8, 8], ['Großer Hebel', 5, 8]]);
    await r.press('left', 'speak', 'right', 'right', 'right', 'up', 'speak');
    await r.expectText('Klick!');

    await fresh(r);
    await r.page.setViewportSize({ width: 1440, height: 1400 }); // room for the last block
    await r.newThing('Vorratstruhe');
    await r.setPicture('Gegenstände', 14);
    await r.newProperty('geöffnet');
    await r.supply('when').click();
    await r.supply('if').click();
    const opened = r.block('if');
    await r.choose(opened, 'Eigenschaft', 'geöffnet');
    await r.drag('say', r.inside(opened, 0));
    await r.write(r.block('say'), 'Die Truhe ist leer.');
    const first = r.inside(opened, 1);
    await r.drag('set', first);
    await r.choose(r.block('set'), 'Eigenschaft', 'geöffnet');
    await r.drag('set', first);
    await r.choose(r.block('set'), 'Eigenschaft', 'Bild');
    await r.pictureSlot(r.block('set')).click();
    await r.choosePicture('Gegenstände', 15);
    await r.drag('give', first);
    await r.choose(r.block('give'), 'Gegenstand', 'Apfel');
    await r.drag('say', first);
    await r.write(r.block('say'), 'Du findest einen Apfel!');
    await r.shootLogic();
    await placeAndTest(r, false, [['Vorratstruhe', ...BESIDE]]);
    await r.press('right', 'speak');
    await r.expectText('Du findest einen Apfel!');
    await r.press('speak', 'speak');
    await r.expectText('Die Truhe ist leer.');
  },
};

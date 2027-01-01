// The steps of each page of the manual (app/handbuch/<name>.html). Every shoot() makes the next picture <name>-<n>.png.
/** @typedef {import('./manual-reader.mjs').Reader} Reader */

/** The flag of the example game stands on 6, 8: what a reader builds goes beside it. */
const RIGHT = [7, 8];

/** Tiles of the child in the tileset „Dorfbewohner“. */
const CHILD = { down: 46, up: 50, right: 54, left: 58 };

/** @type {Record<string, (reader: Reader) => Promise<void>>} */
export const PAGES = {
  async wegweiser(r) {
    await r.openExample();
    await r.newThing('Wegweiser');
    await r.shoot({ x: 0, y: 0, width: 1440, height: 700 }, [
      [r.button('Objekte', r.page.locator('.tabs')), 1], [r.button('Neues Objekt'), 2], [r.button('Bild wählen'), 3],
    ]);
    await r.button('Bild wählen').click();
    await r.button('Gegenstände', r.dialog()).click();
    await r.shoot(r.dialog().locator('.dialog-panel'), [[r.button('Tile 13', r.dialog()), 1]]);
    await r.choosePicture('Gegenstände', 13);

    await r.supply('when').click();
    await r.supply('say').click();
    await r.write(r.block('say'), 'Norden: das alte Haus', 'Osten: der tiefe See');
    await r.shoot(await r.bench(), [[r.supply('when'), 1], [r.supply('say'), 2], [r.block('say').locator('.text-lines'), 3, 'right']]);

    await r.openArea('Welten');
    await r.view('Objekte').click();
    const spot = await r.cellBox(...RIGHT);
    await r.place('Wegweiser', spot);
    await r.shoot(r.AREAS.world, [[r.view('Objekte'), 1], [r.entry('Wegweiser'), 2], [spot, 3, 'right']]);

    await r.test();
    await r.press('right', 'speak');
    await r.expectText('Norden: das alte Haus');
    await r.shoot(r.AREAS.screen);
  },

  async 'hebel-und-tuer'(r) {
    await r.openExample();
    await r.newThing('Tor');
    await r.setPicture('Gegenstände', 7);
    await r.newProperty('offen');
    await r.shoot({ x: 0, y: 0, width: 1440, height: 700 }, [
      [r.button('Neues Objekt'), 1], [r.button('Bild wählen'), 2], [r.button('+ Eigenschaft'), 3],
    ]);

    await r.supply('when').click();
    await r.choose(r.block('when'), 'Auslöser', '„offen“ sich ändert');
    await r.supply('if').click();
    const falls = r.block('if');
    await r.choose(falls, 'Eigenschaft', 'offen');
    await r.shoot(await r.bench(), [
      [r.supply('when'), 1], [r.slot(r.block('when'), 'Auslöser'), 2, 'right'], [r.supply('if'), 3], [r.slot(falls, 'Eigenschaft'), 4, 'above'],
    ]);
    for (const [at, tile, walkable] of /** @type {[number, number, string][]} */ ([[0, 8, 'ja'], [1, 7, 'nein']])) {
      const list = r.inside(falls, at);
      const set = (index) => list.locator(':scope > .is-set').nth(index);
      await r.drag('set', list);
      await r.choose(set(0), 'Eigenschaft', 'Bild');
      await r.pictureSlot(set(0)).click();
      await r.choosePicture('Gegenstände', tile);
      await r.drag('set', list);
      await r.choose(set(1), 'Eigenschaft', 'begehbar');
      await r.choose(set(1), 'Wert', walkable);
    }
    const sets = r.logic().locator('.is-set');
    await r.shootLogic([[sets.nth(0), 1, 'right'], [sets.nth(1), 2, 'right'], [sets.nth(2), 3, 'right']]);

    await r.openArea('Welten');
    await r.view('Objekte').click();
    await r.place('Tor', await r.cellBox(...RIGHT));
    const lever = await r.cellBox(5, 8);
    await r.place('Hebel', lever);
    await r.button('Blöcke').click();
    await r.supply('set').click();
    await r.block('set').getByTitle('In der Welt anklicken').click();
    const gate = await r.cellBox(...RIGHT);
    await r.page.mouse.move(gate.x + 16, gate.y + 16);
    await r.shoot(r.AREAS.world, [
      [r.button('Blöcke'), 1], [r.supply('set'), 2], [r.block('set').getByTitle('In der Welt anklicken'), 3, 'below'], [gate, 4, 'above'],
    ]);
    await r.clickOn(gate);
    await r.pointAway();
    await r.choose(r.block('set'), 'Eigenschaft', 'offen');
    await r.choose(r.block('set'), 'Wert', 'ja');
    await r.shoot(await r.side(380));

    await r.test();
    await r.press('right', 'speak'); // the gate is shut
    await r.expectNoText();
    await r.press('left', 'speak');
    await r.press('right');
    await r.shoot(r.AREAS.screen);
    await r.press('right', 'right', 'up', 'speak'); // through the gate to the button
    await r.expectText('Klick!');
  },

  async 'haus-betreten'(r) {
    const SIZE = /** @type {const} */ ([7, 5]);
    await r.openExample();
    await r.button('Neue Welt').click();
    const [width, height] = [r.dialog().getByLabel('Breite').first(), r.dialog().getByLabel('Höhe').first()];
    await r.dialog().locator('#world-name').fill('Küche');
    await width.fill(String(SIZE[0]));
    await height.fill(String(SIZE[1]));
    await r.button('Anlegen', r.dialog()).click();
    await r.layer('Boden').click();
    const planks = r.tile(15);
    await planks.click();
    await r.fillCells(0, 0, SIZE[0] - 1, SIZE[1] - 1, ...SIZE);
    await r.pointAway();
    await r.shoot(r.AREAS.screen, [[r.button('Neue Welt'), 1], [r.layer('Boden'), 2, 'right'], [planks, 3, 'below'], [await r.cellBox(5, 1, ...SIZE), 4]]);

    await r.newThing('Eingang');
    await r.setPicture('Gegenstände', 8);
    await r.property('begehbar').selectOption({ label: 'ja' });
    await r.supply('when').click();
    await r.choose(r.block('when'), 'Auslöser', 'betreten');
    await r.supply('goto').click();
    await r.block('goto').getByTitle('Welt und Feld wählen').click();
    const arrival = await r.goalBox('Küche', 3, 3, ...SIZE);
    await r.page.mouse.move(arrival.x + arrival.width / 2, arrival.y + arrival.height / 2);
    await r.shoot(r.dialog().locator('.dialog-panel'), [[r.button('Küche', r.dialog()), 1], [arrival, 2, 'right']]);
    await r.clickOn(arrival);
    await r.choose(r.block('goto'), 'Richtung', 'nach oben');
    await r.shoot({ x: 0, y: 0, width: 1440, height: 700 }, [
      [r.property('begehbar'), 1, 'above'], [r.slot(r.block('when'), 'Auslöser'), 2, 'right'], [r.slot(r.block('goto'), 'Richtung'), 3, 'right'],
    ]);

    await r.openArea('Welten');
    await r.listed('Quellental').click();
    await r.view('Begehbarkeit').click();
    await r.page.locator('.walk-brush').first().click();
    const wall = await r.cellBox(7, 5);
    await r.clickOn(wall);
    await r.pointAway();
    await r.shoot({ ...r.AREAS.world, height: 560 }, [[r.view('Begehbarkeit'), 1], [r.page.locator('.walk-brush').first(), 2], [wall, 3, 'right']]);
    await r.view('Objekte').click();
    await r.place('Eingang', wall);

    await r.listed('Küche').click();
    const mat = await r.cellBox(3, 4, ...SIZE);
    await r.place('Fußmatte', mat);
    await r.button('Blöcke').click();
    await r.supply('when').click();
    await r.choose(r.block('when'), 'Auslöser', 'betreten');
    await r.supply('goto').click();
    await r.block('goto').getByTitle('Welt und Feld wählen').click();
    const outside = await r.goalBox('Quellental', 7, 6, 28, 26);
    await r.clickOn(outside);
    await r.pointAway();
    await r.shoot(r.AREAS.world, [[mat, 1, 'right'], [r.slot(r.block('when'), 'Auslöser'), 2, 'right'], [r.block('goto').getByTitle('Welt und Feld wählen'), 3, 'right']]);

    await r.test();
    await r.expectWorld('Quellental');
    await r.press('up', 'up', 'right');
    await r.shoot(r.AREAS.screen);
    await r.press('up');
    await r.settle(900);
    await r.expectWorld('Küche');
    await r.press('left'); // he can move: the floor is free
    await r.shoot(r.AREAS.screen);
    await r.press('right', 'down');
    await r.settle(900);
    await r.expectWorld('Quellental');
  },

  async 'um-hilfe-bitten'(r) {
    await r.openExample();
    await r.openArea('Figuren');
    await r.view('Logik').click();
    await r.button('+ Eigenschaft').click();
    await r.dialog().locator('#property-name').fill('hilft Mia');
    await r.button('Anlegen', r.dialog()).click();
    await r.shoot({ x: 0, y: 0, width: 1440, height: 560 }, [
      [r.button('Figuren', r.page.locator('.tabs')), 1], [r.view('Logik'), 2], [r.button('+ Eigenschaft'), 3],
    ]);

    await r.button('Neue Figur').click();
    await r.enterName('Mia');
    await r.view('Aussehen').click();
    await r.button('Dorfbewohner', r.strip()).click();
    for (const [side, tile] of /** @type {[string, number][]} */ ([['left', CHILD.left], ['up', CHILD.up], ['right', CHILD.right], ['down', CHILD.down]])) {
      await r.page.locator(`.look.${side}`).click();
      await r.button('Dorfbewohner', r.strip()).click();
      await r.tile(tile).click();
    }
    await r.shoot(r.AREAS.screen, [
      [r.button('Neue Figur'), 1], [r.view('Aussehen'), 2], [r.page.locator('.look.down'), 3], [r.tile(CHILD.down), 4],
    ]);

    await r.view('Logik').click();
    await r.supply('when').click();
    await r.supply('if').click();
    const falls = r.block('if');
    await r.choose(falls, 'Wer', 'Spielfigur');
    await r.choose(falls, 'Eigenschaft', 'hilft Mia');
    await r.drag('say', r.inside(falls, 0));
    await r.write(r.block('say'), 'Mia: Hast du meine Katze', 'schon gefunden?');
    await r.drag('ask', r.inside(falls, 1));
    const ask = r.block('ask');
    await r.write(ask, 'Mia: Meine Katze ist weg.', 'Hilfst du mir suchen?');
    await r.shoot(await r.bench(), [
      [r.slot(falls, 'Wert'), 1, 'right'], [r.block('say').locator('.text-lines'), 2, 'right'], [ask.locator('.text-lines'), 3, 'right'],
    ]);
    const yes = r.inside(ask, 0);
    await r.drag('set', yes);
    await r.choose(r.block('set'), 'Wer', 'Spielfigur');
    await r.choose(r.block('set'), 'Eigenschaft', 'hilft Mia');
    await r.drag('say', yes);
    await r.write(yes.locator('.is-say'), 'Mia: Danke! Sie mag Fisch.');
    const no = r.inside(ask, 1);
    await r.drag('say', no);
    await r.write(no.locator('.is-say'), 'Mia: Schade.');
    await r.shootLogic([[r.slot(r.block('set'), 'Wert'), 1, 'right'], [yes.locator('.is-say .text-lines'), 2, 'right'], [no.locator('.is-say .text-lines'), 3, 'right']]);

    await r.openArea('Welten');
    await r.view('Objekte').click();
    await r.button('Figuren', r.strip()).click();
    const spot = await r.cellBox(...RIGHT);
    await r.place('Mia', spot);
    await r.shoot(r.AREAS.world, [[r.view('Objekte'), 1], [r.button('Figuren', r.strip()), 2], [r.entry('Mia'), 3], [spot, 4, 'right']]);

    await r.test();
    await r.press('right', 'speak');
    await r.expectText('Meine Katze ist weg');
    await r.settle(600);
    await r.shoot(r.AREAS.screen);
    await r.press('speak');
    await r.expectText('Danke!');
    await r.press('speak', 'speak');
    await r.expectText('schon gefunden?');
  },

  async 'schluessel-und-truhe'(r) {
    await r.openExample();
    await r.openArea('Gegenstände');
    await r.button('Neuer Gegenstand').click();
    await r.enterName('Kleiner Schlüssel');
    await r.tile(4).click();
    await r.page.getByLabel('Zeile 1', { exact: true }).filter({ visible: true }).fill('Kleiner Schlüssel: Was er');
    await r.page.getByLabel('Zeile 2', { exact: true }).filter({ visible: true }).fill('wohl aufschließt?');
    await r.shoot(r.AREAS.screen, [[r.button('Neuer Gegenstand'), 1], [r.tile(4), 2], [r.page.getByLabel('Zeile 1', { exact: true }).filter({ visible: true }), 3, 'left']]);

    await r.newThing('Fundstück');
    await r.setPicture('Gegenstände', 4);
    await r.property('begehbar').selectOption({ label: 'ja' });
    await r.supply('when').click();
    await r.choose(r.block('when'), 'Auslöser', 'betreten');
    await r.supply('if').click();
    const found = r.block('if');
    await r.choose(found, 'Eigenschaft', 'Bild');
    const picked = r.inside(found, 0);
    await r.drag('give', picked);
    await r.choose(r.block('give'), 'Gegenstand', 'Kleiner Schlüssel');
    await r.drag('set', picked);
    await r.choose(r.block('set'), 'Eigenschaft', 'Bild');
    await r.pictureSlot(r.block('set')).click();
    await r.button('Leer', r.dialog()).click();
    await r.button('Übernehmen', r.dialog()).click();
    await r.drag('say', picked);
    await r.write(r.block('say'), 'Ein kleiner Schlüssel!');
    await r.shoot(r.AREAS.screen, [
      [r.property('begehbar'), 1, 'above'], [r.slot(r.block('when'), 'Auslöser'), 2, 'right'], [r.pictureSlot(found), 3, 'right'],
      [r.slot(r.block('give'), 'Gegenstand'), 4, 'right'], [r.pictureSlot(r.block('set')), 5, 'right'], [r.block('say').locator('.text-lines'), 6, 'right'],
    ]);

    await r.newThing('Schatztruhe');
    await r.setPicture('Gegenstände', 14);
    await r.supply('when').click();
    await r.supply('if').click();
    const shut = r.block('if', 0);
    await r.choose(shut, 'Eigenschaft', 'Bild');
    await r.drag('if', r.inside(shut, 0));
    const hasKey = r.block('if', 1);
    await r.choose(hasKey, 'Wer', 'Spielfigur');
    await r.choose(hasKey, 'Eigenschaft', 'Kleiner Schlüssel');
    const unlocked = r.inside(hasKey, 0);
    await r.drag('give', unlocked);
    await r.choose(r.block('give'), 'Geben oder nehmen', 'Nimm');
    await r.choose(r.block('give'), 'Gegenstand', 'Kleiner Schlüssel');
    await r.drag('set', unlocked);
    await r.choose(r.block('set'), 'Eigenschaft', 'Bild');
    await r.pictureSlot(r.block('set')).click();
    await r.choosePicture('Gegenstände', 15);
    await r.drag('give', unlocked);
    await r.choose(r.block('give'), 'Gegenstand', 'Apfel');
    await r.drag('say', unlocked);
    await r.write(unlocked.locator('.is-say'), 'Die Truhe springt auf.', 'Darin liegt ein Apfel!');
    await r.drag('say', r.inside(hasKey, 1));
    await r.write(r.inside(hasKey, 1).locator('.is-say'), 'Verschlossen.');
    await r.shootLogic([
      [r.pictureSlot(shut), 1, 'right'], [r.slot(hasKey, 'Eigenschaft'), 2, 'right'], [r.slot(r.block('give', 0), 'Gegenstand'), 3, 'right'],
      [r.pictureSlot(r.block('set')), 4, 'right'], [r.slot(r.block('give'), 'Gegenstand'), 5, 'right'], [unlocked.locator('.is-say .text-lines'), 6, 'right'],
      [r.inside(hasKey, 1).locator('.is-say .text-lines'), 7, 'right'],
    ]);

    await r.openArea('Welten');
    await r.view('Objekte').click();
    const [above, right] = [await r.cellBox(6, 7), await r.cellBox(...RIGHT)];
    await r.place('Fundstück', above);
    await r.place('Schatztruhe', right);
    await r.shoot({ ...r.AREAS.world, width: 704 }, [[above, 1, 'left'], [right, 2, 'right']]);

    await r.test();
    await r.press('right', 'speak');
    await r.expectText('Verschlossen.');
    await r.press('speak', 'up');
    await r.expectText('Ein kleiner Schlüssel!');
    await r.press('speak', 'down', 'right', 'speak');
    await r.expectText('Die Truhe springt auf.');
    await r.shoot(r.AREAS.screen);
    await r.press('speak', 'speak');
    await r.expectNoText();
    await r.press('bag');
    await r.expectText('Apfel');
  },

  async 'schwimmen-und-springen'(r) {
    await r.openExample();
    await r.newThing('Bach');
    await r.setPicture('Dorf und Wald', 10);
    for (let count = 1; count < 4; count++) await r.button('Ein Tile mehr').click();
    await r.supply('when').click();
    await r.choose(r.block('when'), 'Auslöser', 'angestoßen');
    await r.supply('if').click();
    const swims = r.block('if');
    await r.choose(swims, 'Wer', 'Spielfigur');
    await r.choose(swims, 'Eigenschaft', 'kann schwimmen');
    await r.drag('admit', r.inside(swims, 0));
    await r.drag('say', r.inside(swims, 1));
    await r.write(r.block('say'), 'Der Bach ist zu tief.');
    await r.shoot(r.AREAS.screen, [
      [r.button('Ein Tile mehr'), 1], [r.slot(r.block('when'), 'Auslöser'), 2, 'right'], [r.slot(swims, 'Eigenschaft'), 3, 'above'],
      [r.block('admit'), 4, 'right'], [r.block('say').locator('.text-lines'), 5, 'right'],
    ]);
    for (const [trigger, look] of [['betreten', 'Schwimmen'], ['verlassen', 'Gehen']]) {
      await r.supply('when').click();
      await r.choose(r.block('when'), 'Auslöser', trigger);
      await r.supply('set').click();
      await r.choose(r.block('set'), 'Wer', 'Spielfigur');
      await r.choose(r.block('set'), 'Eigenschaft', 'Aussehen');
      await r.choose(r.block('set'), 'Wert', look);
    }
    await r.shootLogic([[r.slot(r.block('set', 0), 'Wert'), 1, 'right'], [r.slot(r.block('set', 1), 'Wert'), 2, 'right']]);

    await r.newThing('Spalt');
    await r.setPicture('Gegenstände', 18);
    await r.supply('when').click();
    await r.choose(r.block('when'), 'Auslöser', 'angestoßen');
    await r.supply('if').click();
    const jumps = r.block('if');
    await r.choose(jumps, 'Wer', 'Spielfigur');
    await r.choose(jumps, 'Eigenschaft', 'kann springen');
    await r.drag('move', r.inside(jumps, 0));
    const move = r.block('move');
    await r.choose(move, 'Richtung', 'in Blickrichtung');
    await r.slot(move, 'Felder').fill('2');
    await r.slot(move, 'Felder').press('Enter');
    await r.choose(move, 'Wie', 'springend');
    await r.drag('say', r.inside(jumps, 1));
    await r.write(r.block('say'), 'Der Spalt ist zu breit.');
    await r.shoot(await r.bench(), [
      [r.slot(move, 'Richtung'), 1, 'right'], [r.slot(move, 'Felder'), 2, 'below'], [r.slot(move, 'Wie'), 3, 'right'],
    ]);

    await r.openArea('Welten');
    await r.view('Objekte').click();
    const cells = [await r.cellBox(5, 8), await r.cellBox(...RIGHT), await r.cellBox(8, 8)];
    await r.place('Spalt', cells[0]);
    await r.place('Bach', cells[1]);
    await r.clickOn(cells[2]);
    await r.pointAway();
    await r.shoot({ ...r.AREAS.world, width: 704 }, [[cells[0], 1, 'left'], [cells[2], 2, 'right']]);
    await r.test();
    await r.press('right');
    await r.expectText('Der Bach ist zu tief.');
    await r.press('speak', 'left');
    await r.expectText('Der Spalt ist zu breit.');
    await r.press('speak');
    await r.leaveTest();

    await r.openArea('Gegenstände');
    for (const item of ['Sprungstiefel', 'Flossen']) {
      await r.listed(item).click();
      await r.amount().fill('1');
      await r.amount().press('Enter');
    }
    await r.shoot(r.AREAS.screen, [
      [r.listed('Flossen'), 1], [r.page.locator('.grants label').filter({ hasText: 'kann schwimmen' }).locator('input'), 2, 'left'], [r.amount(), 3, 'above'],
    ]);

    await r.test();
    await r.press('right');
    await r.settle(300);
    await r.shoot(r.AREAS.screen);
    await r.press('right', 'right', 'up', 'speak'); // through the brook to the button
    await r.expectText('Klick!');
    await r.button('Von vorn').click();
    await r.settle(300);
    await r.press('left');
    await r.settle(600);
    await r.press('down', 'left', 'speak'); // over the gap to the child
    await r.expectText('Kind:');
  },

  async 'erstes-spiel'(r) {
    const SIZE = /** @type {const} */ ([16, 9]);
    await r.page.goto(`${r.address}#/`);
    await r.page.locator('.new-card').click();
    await r.enterName('Mein erstes Spiel');
    await r.page.locator('.card').filter({ hasText: 'Mein erstes Spiel' }).getByRole('link', { name: 'Bearbeiten' }).click();
    await r.button('Zu den Tilesets').click();
    await r.button('Neues Tileset').click();
    await r.dialog().locator('#tileset-name').fill('Landschaft');
    await r.button('Anlegen', r.dialog()).click();

    // Meadow
    await r.color(35).click();
    await r.tool('Füllen').click();
    await r.paint([[3, 3]]);
    await r.color(34).click();
    await r.tool('Stift').click();
    for (const spot of [[2, 3], [3, 2], [11, 5], [12, 4], [6, 10], [7, 9], [13, 12], [14, 11], [1, 13]]) await r.paint([spot]);
    await r.pointAway();
    await r.shoot(r.AREAS.screen, [[r.color(35), 1, 'left'], [r.tool('Füllen'), 2], [r.canvas(), 3]]);
    // Wall
    await r.button('Tile', r.strip()).click();
    await r.color(4).click();
    await r.tool('Füllen').click();
    await r.paint([[3, 3]]);
    await r.color(2).click();
    await r.tool('Linie').click();
    for (const line of [[[0, 3], [15, 3]], [[0, 7], [15, 7]], [[0, 11], [15, 11]], [[0, 15], [15, 15]], [[4, 0], [4, 3]], [[12, 4], [12, 7]], [[4, 8], [4, 11]], [[12, 12], [12, 15]]]) await r.paint(line);
    await r.pointAway();
    await r.shoot(r.AREAS.screen, [[r.button('Tile', r.strip()), 1], [r.tool('Linie'), 2], [r.canvas(), 3]]);

    // World
    await r.openArea('Welten');
    await r.button('Neue Welt').click();
    await r.dialog().locator('#world-name').fill('Wiese');
    await r.dialog().getByLabel('Breite').first().fill(String(SIZE[0]));
    await r.dialog().getByLabel('Höhe').first().fill(String(SIZE[1]));
    await r.button('Anlegen', r.dialog()).click();
    await r.layer('Boden').click();
    await r.tile(1).click();
    await r.fillCells(0, 0, SIZE[0] - 1, SIZE[1] - 1, ...SIZE);
    await r.layer('Objekte').click();
    await r.tile(2).click();
    await r.fillCells(5, 3, 10, 3, ...SIZE);
    await r.pointAway();
    await r.shoot(r.AREAS.screen, [
      [r.layer('Boden'), 1, 'right'], [r.tile(1), 2, 'below'], [await r.cellBox(15, 0, ...SIZE), 3], [r.layer('Objekte'), 4, 'right'], [r.tile(2), 5], [await r.cellBox(10, 3, ...SIZE), 6],
    ]);
    await r.view('Begehbarkeit').click();
    await r.page.locator('.walk-brush').nth(1).click();
    await r.fillCells(5, 3, 10, 3, ...SIZE);
    await r.pointAway();
    await r.shoot({ ...r.AREAS.world, height: 560 }, [[r.view('Begehbarkeit'), 1], [r.page.locator('.walk-brush').nth(1), 2], [await r.cellBox(10, 3, ...SIZE), 3]]);

    // Character
    await r.openArea('Tilesets');
    await r.button('Neues Tileset').click();
    await r.dialog().locator('#tileset-name').fill('Leute');
    await r.dialog().getByRole('button', { name: 'Figuren' }).click();
    await r.button('Anlegen', r.dialog()).click();
    await r.tool('Rechteck').click();
    for (const [slot, from, to] of /** @type {[number, number[], number[]][]} */ ([
      [21, [4, 12], [11, 18]], [10, [4, 10], [11, 13]], [27, [4, 19], [11, 25]], [50, [5, 26], [6, 30]], [50, [9, 26], [10, 30]],
    ])) {
      await r.color(slot).click();
      await r.paint([from, to]);
    }
    await r.color(1).click();
    await r.tool('Stift').click();
    await r.paint([[6, 15]]);
    await r.paint([[9, 15]]);
    await r.pointAway();
    await r.shoot(r.AREAS.screen, [[r.button('Neues Tileset'), 1], [r.tool('Rechteck'), 2], [r.canvas(), 3]]);

    await r.openArea('Figuren');
    await r.button('Neue Figur').click();
    await r.enterName('Ich');
    for (const side of ['up', 'left', 'right', 'down']) {
      await r.page.locator(`.look.${side}`).click();
      await r.tile(1).click();
    }
    await r.pointAway();
    await r.shoot(r.AREAS.screen, [[r.button('Neue Figur'), 1], [r.page.locator('.look.up'), 2], [r.tile(1), 3]]);

    await r.openArea('Welten');
    await r.view('Tiles').click();
    await r.button('Fahne setzen').click();
    const start = await r.cellBox(7, 6, ...SIZE);
    await r.clickOn(start);
    await r.pointAway();
    await r.shoot(r.AREAS.screen, [[r.button('Fahne setzen'), 1, 'right'], [start, 2, 'right'], [r.button('Testen'), 3], [r.button('Speichern'), 4]]);

    await r.test();
    await r.expectWorld('Wiese');
    await r.press('up', 'up', 'up');
    await r.shoot(r.AREAS.screen);
    await r.leaveTest();
    await r.button('Speichern').click();
    await r.page.locator('.bar button:disabled', { hasText: 'Speichern' }).waitFor();
  },

  async index(r) {
    await r.page.goto(`${r.address}#/`);
    await r.page.locator('.new-card').waitFor();
    await r.settle(500);
    await r.shoot({ x: 100, y: 40, width: 1240, height: 600 }, [
      [r.page.getByRole('link', { name: 'Spielen' }), 1, 'below'], [r.page.getByRole('link', { name: 'Bearbeiten' }), 2, 'below'], [r.page.locator('.new-card'), 3],
      [r.button('Spiel importieren'), 4],
    ]);
    await r.openExample();
    await r.shoot(r.AREAS.screen, [
      [r.button('Welten', r.page.locator('.tabs')), 1, 'left'], [r.page.locator('.tilesets').filter({ visible: true }), 2], [r.page.locator('.bench .map').filter({ visible: true }), 3],
      [r.strip(), 4], [r.page.locator('.side').filter({ visible: true }), 5, 'inside'], [r.button('Speichern'), 6], [r.button('Testen'), 7],
    ]);
  },
};

// What a reader of the manual does in the app, for tools/manual-pages.mjs: clicks, drags, types, plays and takes pictures.
import assert from 'node:assert/strict';

const MARK = 32;
/** Side of a cell in points and its zoom when a world is opened in the editor. */
const CELL = 16;
const ZOOM = 2;
/** Milliseconds until a step, a turn or a text has come, also on a slow computer. */
const STEP = 800;
/** Side of a cell in the test run, and where the row of the flag of the example game begins. */
const PLAY_CELL = 80;
const FLAG_TOP = 447;

/** @typedef {import('playwright').Locator} Locator */
/** @typedef {{ x: number, y: number, width: number, height: number }} Box */
/** @typedef {ReturnType<typeof createReader>} Reader */

/** @param {import('playwright').Page} page @param {{ address: string, pathOf: (number: number) => string }} options */
export function createReader(page, { address, pathOf }) {
  /** Visible ones only, because hidden editors stay in the page. @param {string} name @param {Locator} [within] @returns {Locator} */
  const button = (name, within) => (within ?? page).getByRole('button', { name, exact: true }).filter({ visible: true });
  const dialog = () => page.locator('dialog[open]');
  const settle = (time = 250) => page.waitForTimeout(time);
  let count = 0;

  /**
   * Takes the next picture.
   * @param {Locator|Box} area
   * @param {[Locator|Box, number, ('left'|'right'|'inside'|'above'|'below')?][]} [marks] number at the upper right corner, or at another place
   * @param {import('playwright').Page} [screen] another page than that of the reader
   */
  async function shoot(area, marks = [], screen = page) {
    await settle();
    await screen.evaluate(() => document.fonts.ready);
    const boxOf = async (target) => {
      const box = 'boundingBox' in target ? await target.boundingBox() : target;
      assert.ok(box, `not visible: ${target}`);
      return box;
    };
    for (const [target, number, side = 'corner'] of marks) {
      const box = await boxOf(target);
      const middle = { x: box.x + (box.width - MARK) / 2, y: box.y + (box.height - MARK) / 2 };
      const { left, top } = {
        corner: { left: box.x + box.width - 7, top: box.y - MARK + 9 },
        left: { left: box.x - MARK - 3, top: middle.y },
        right: { left: box.x + box.width + 3, top: middle.y },
        inside: { left: box.x + box.width - MARK - 10, top: box.y + 10 },
        above: { left: middle.x, top: box.y - MARK + 2 },
        below: { left: middle.x, top: box.y + box.height + 2 },
      }[side];
      await screen.evaluate(({ left, top, number, size }) => {
        const mark = document.createElement('b');
        mark.className = 'manual-mark';
        mark.textContent = String(number);
        mark.style.cssText = `position:fixed;z-index:99;left:${left}px;top:${top}px;width:${size}px;height:${size}px;display:grid;place-items:center;background:#ef4b3c;color:#fff;font:400 24px/1 Pixel;box-shadow:0 -3px 0 #262a52,0 3px 0 #262a52,-3px 0 0 #262a52,3px 0 0 #262a52`;
        (document.querySelector('dialog[open]') ?? document.body).append(mark);
      }, { left, top, number, size: MARK });
    }
    count++;
    await screen.screenshot({ path: pathOf(count), clip: await boxOf(area) });
    await screen.evaluate(() => document.querySelectorAll('.manual-mark').forEach((mark) => mark.remove()));
  }

  /** Around several things, with a margin. @param {Locator[]} targets @returns {Promise<Box>} */
  async function around(targets, margin = 8) {
    const boxes = await Promise.all(targets.map((target) => target.boundingBox()));
    const [x, y] = [Math.min(...boxes.map((box) => box.x)) - margin, Math.min(...boxes.map((box) => box.y)) - margin];
    return {
      x, y,
      width: Math.max(...boxes.map((box) => box.x + box.width)) + margin - x,
      height: Math.max(...boxes.map((box) => box.y + box.height)) + margin - y,
    };
  }

  // Getting around

  async function openExample() {
    await page.goto(`${address}#/`);
    await page.getByRole('link', { name: 'Bearbeiten' }).click();
    await page.locator('.map-overlay').waitFor();
    await settle(500);
  }
  /** @param {'Welten'|'Objekte'|'Figuren'|'Gegenstände'|'Klänge'|'Tilesets'|'Design'} name */
  async function openArea(name) {
    await button(name, page.locator('.tabs')).click();
    await settle();
  }
  /** View of the world editor. @param {'Tiles'|'Begehbarkeit'|'Objekte'} name */
  const view = (name) => button(name, page.locator('.bench-bar'));
  /** Answers the dialog that asks for a name. @param {string} name */
  async function enterName(name) {
    await dialog().locator('#name-field').fill(name);
    await button('Anlegen', dialog()).click();
  }
  /** @param {string} name */
  async function newThing(name) {
    await openArea('Objekte');
    await button('Neues Objekt').click();
    await enterName(name);
  }
  /** In the open dialog. @param {string} tileset @param {number} tile from 1 */
  async function choosePicture(tileset, tile) {
    await button(tileset, dialog()).click();
    await button(`Tile ${tile}`, dialog()).click();
    const done = button('Übernehmen', dialog());
    if (await done.count()) await done.click();
  }
  /** Of an object in its editor. @param {string} tileset @param {number} tile */
  async function setPicture(tileset, tile) {
    await button('Bild wählen').click();
    await choosePicture(tileset, tile);
  }
  /** @param {string} name @param {'Ja/Nein'|'Zahl'} type */
  async function newProperty(name, type = 'Ja/Nein') {
    await button('+ Eigenschaft').click();
    await dialog().locator('#property-name').fill(name);
    await button(type, dialog()).click();
    await button('Anlegen', dialog()).click();
  }

  // Worlds

  /** A cell of the map that is not scrolled; small worlds lie in the middle. @param {number} x @param {number} y @returns {Promise<Box>} */
  async function cellBox(x, y, width = Infinity, height = Infinity) {
    const map = /** @type {Box} */ (await page.locator('.map-overlay').filter({ visible: true }).first().boundingBox());
    const side = CELL * ZOOM;
    const from = (room, size) => Math.max(0, (room - size * side) / 2);
    const [left, top] = [width === Infinity ? 0 : from(map.width, width), height === Infinity ? 0 : from(map.height, height)];
    return { x: map.x + left + x * side, y: map.y + top + y * side, width: side, height: side };
  }
  /** @param {Box} box */
  const clickOn = ({ x, y, width, height }) => page.mouse.click(x + width / 2, y + height / 2);
  /** Moves the pointer away, so that no cell is framed. */
  const pointAway = () => page.mouse.move(720, 4);
  /** Presses the mouse in the first box and moves through the others. @param {Box[]} boxes */
  async function dragThrough(boxes) {
    const middle = ({ x, y, width, height }) => /** @type {const} */ ([x + width / 2, y + height / 2]);
    await page.mouse.move(...middle(boxes[0]));
    await page.mouse.down();
    for (const box of boxes) await page.mouse.move(...middle(box));
    await page.mouse.up();
  }
  /** Fills cells line by line, in turn to the right and to the left. */
  async function fillCells(fromX, fromY, toX, toY, width, height) {
    const boxes = [];
    for (let y = fromY; y <= toY; y++) {
      const ends = (y - fromY) % 2 ? [toX, fromX] : [fromX, toX];
      for (const x of ends) boxes.push(await cellBox(x, y, width, height));
    }
    await dragThrough(boxes);
  }
  /** An object or a character below the map. @param {string} name */
  const entry = (name) => page.locator('.objects .object').filter({ has: page.getByText(name, { exact: true }) });
  /** @param {string} name @param {Box} box */
  async function place(name, box) {
    await entry(name).scrollIntoViewIfNeeded();
    await entry(name).click();
    await clickOn(box);
    await pointAway();
  }
  /** A cell in the dialog "Ziel wählen". @param {string} world @param {number} x @param {number} y @param {number} width of the world @param {number} height */
  async function goalBox(world, x, y, width, height) {
    await button(world, dialog()).click();
    await settle();
    const zoom = parseInt(await dialog().locator('.zoom').textContent() ?? '', 10) / 100;
    const map = /** @type {Box} */ (await dialog().locator('.goal-map canvas').boundingBox());
    const side = CELL * zoom;
    return {
      x: map.x + map.width / 2 + (x - width / 2) * side, y: map.y + map.height / 2 + (y - height / 2) * side, width: side, height: side,
    };
  }

  // Parts of the editors

  const strip = () => page.locator('.strip').filter({ visible: true });
  /** In the strip at the bottom. @param {number} number */
  const tile = (number) => button(`Tile ${number}`, strip());
  /** @param {string} name */
  const layer = (name) => page.locator('.layer').filter({ visible: true }).filter({ hasText: name });
  /** An entry of the list on the left side. @param {string} name */
  const listed = (name) => page.locator('.tilesets .entry-button').filter({ visible: true }).filter({ has: page.getByText(name, { exact: true }) });
  /** Value of a property on the right side. @param {string} name */
  const property = (name) => page.locator('.side').filter({ visible: true }).getByLabel(name, { exact: true });
  /** How many of an item are in the bag at the beginning. */
  const amount = () => page.getByLabel('Anzahl in der Tasche', { exact: true }).filter({ visible: true });
  /** A colour of the palette. @param {number} slot */
  const color = (slot) => page.locator('.side').filter({ visible: true }).locator('.palette button').nth(slot);
  /** @param {string} name */
  const tool = (name) => page.locator('.tool').filter({ hasText: name });
  /** Where tiles are painted. */
  const canvas = () => page.locator('.paint-overlay');
  /** Draws from point to point of the tile. @param {number[][]} points */
  async function paint(points) {
    const box = /** @type {Box} */ (await canvas().boundingBox());
    const side = box.width / Number(await page.locator('.paint-sheet canvas').first().getAttribute('width'));
    await dragThrough(points.map(([x, y]) => ({ x: box.x + x * side, y: box.y + y * side, width: side, height: side })));
  }

  // Logic

  const supply = (kind) => page.locator(`.supply .is-${kind}`).filter({ visible: true });
  const logic = () => page.locator('.logic').filter({ visible: true });
  /** @param {string} kind @param {number} [at] from the top, negative from the bottom */
  const block = (kind, at = -1) => logic().locator(`.block.is-${kind}`).nth(at);
  /** The place for blocks inside a block. @param {Locator} outer @param {number} [at] 1 for "sonst" or the second answer */
  const inside = (outer, at = 0) => outer.locator(':scope > .block-list').nth(at);
  /** Drags a new block to the end of a list. @param {string} kind @param {Locator} list */
  async function drag(kind, list) {
    const end = list.locator(':scope > .block-end');
    await end.scrollIntoViewIfNeeded();
    const from = /** @type {Box} */ (await supply(kind).boundingBox());
    const to = /** @type {Box} */ (await end.boundingBox());
    await page.mouse.move(from.x + 20, from.y + 15);
    await page.mouse.down();
    await page.mouse.move(to.x + 40, to.y - 10, { steps: 4 });
    await page.mouse.move(to.x + 30, to.y + to.height / 2, { steps: 2 });
    await page.mouse.up();
    await pointAway();
  }
  /** A slot of this block, not of those inside it. @param {Locator} outer @param {string} name */
  const slot = (outer, name) => outer.locator(':scope > .block-line').getByLabel(name, { exact: true });
  /** A slot that is a menu. @param {Locator} outer @param {string} name of the slot @param {string} text the choice */
  const choose = (outer, name, text) => slot(outer, name).selectOption({ label: text });
  /** @param {Locator} outer @param {...string} lines */
  async function write(outer, ...lines) {
    for (const [at, line] of lines.entries()) await outer.locator(':scope > .block-line .text-lines textarea').nth(at).fill(line);
    await page.evaluate(() => /** @type {HTMLElement} */ (document.activeElement)?.blur());
  }
  /** Takes a picture of a whole logic, in a window that is high enough for it. @param {Parameters<typeof shoot>[1]} [marks] */
  async function shootLogic(marks) {
    await page.setViewportSize({ width: 1440, height: 1800 });
    await settle();
    await shoot(await around([logic().locator('.is-when').first(), logic().locator('.is-when').last()], 12), marks);
    await page.setViewportSize({ width: 1440, height: 900 });
  }
  /** Opens the dialog of a slot with a picture. @param {Locator} outer */
  const pictureSlot = (outer) => outer.locator(':scope > .block-line').getByTitle('Bild wählen');

  // Playing

  async function test() {
    await button('Testen').click();
    await page.locator('.game-head').waitFor();
    await settle(1000);
  }
  const KEYS = { up: 'ArrowUp', right: 'ArrowRight', down: 'ArrowDown', left: 'ArrowLeft', speak: 'Space', bag: 'KeyI' };
  /** @param {...keyof typeof KEYS} names */
  async function press(...names) {
    for (const name of names) {
      await page.keyboard.press(KEYS[name], { delay: 60 });
      await settle(STEP);
    }
  }
  const leaveTest = () => page.keyboard.press('Escape');
  /** The promise of the page came true. @param {string} text */
  async function expectText(text) {
    const said = page.locator('.game .speech:not(.away) .say-text:not(.probe)');
    await said.filter({ hasText: text }).waitFor().catch(async () => {
      assert.fail(`expected „${text}“, the game shows: ${await said.count() ? await said.textContent() : 'no text'}`);
    });
  }
  async function expectNoText() {
    await settle(); // one that is still to come
    await page.locator('.game .speech:not(.away)').waitFor({ state: 'detached' });
  }
  /** @param {string} name */
  async function expectWorld(name) {
    assert.equal(await page.locator('.game-head h2').textContent(), name);
  }

  /** Waits until a cell near the flag of the example game looks different, because somebody came or went. @param {number} x @param {number} y @param {() => Promise<void>} [act] @param {number} [reach] cells around it that count too */
  async function expectChange(x, y, act = async () => {}, reach = 0) {
    const side = (1 + 2 * reach) * PLAY_CELL - 20;
    const clip = { x: (x - reach) * PLAY_CELL + 10, y: FLAG_TOP + (y - 8 - reach) * PLAY_CELL + 10, width: side, height: side };
    const before = await page.screenshot({ clip });
    await act();
    for (let tries = 0; tries < 40; tries++) {
      if (!before.equals(await page.screenshot({ clip }))) return;
      await settle();
    }
    assert.fail(`nothing changed on ${x}, ${y}`);
  }

  return {
    page, address, button, dialog, settle, shoot, around, openExample, openArea, view, enterName, newThing, choosePicture, setPicture, newProperty,
    cellBox, clickOn, pointAway, dragThrough, fillCells, entry, place, goalBox, supply, logic, block, inside, drag, choose, write, shootLogic, pictureSlot,
    slot, strip, tile, layer, listed, property, amount, color, tool, canvas, paint,
    test, press, leaveTest, expectText, expectNoText, expectWorld, expectChange,
    /** Areas of the screen that pages show. */
    AREAS: {
      screen: { x: 0, y: 0, width: 1440, height: 900 },
      /** World editor without its list on the left. */
      world: { x: 256, y: 88, width: 1184, height: 812 },
    },
    /** The right side with this height. */
    side: async (height) => {
      const box = /** @type {Box} */ (await page.locator('.side').filter({ visible: true }).boundingBox());
      return { x: box.x - 8, y: box.y - 8, width: box.width + 16, height };
    },
    /** Logic and supply of the editor of objects or characters. */
    bench: () => around([page.locator('.bench').filter({ visible: true }), page.locator('.strip').filter({ visible: true })]),
  };
}

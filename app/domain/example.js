// The supplied example game. It has a fixed id, so that its file replaces it on another device.
import { elder, heroLooks } from '../art/characters.js';
import { cut, paint } from '../art/picture.js';
import {
  cliff, cloud, door, fire, flowers, grass, path, pathEdges, planks, roof, stone, tree, water,
} from '../art/world.js';
import { DEFAULT_DURATION, DEFAULT_LOOK_DURATION } from './game.js';
import { DEFAULT_PALETTE, EMPTY_SLOT } from './palette.js';

/** @typedef {import('../art/picture.js').Picture} Picture */

export const EXAMPLE_ID = 'beispielspiel';

const SIZE = 16;

const TILESET_ID = 'dorf-und-wald';
const CHARACTERS_ID = 'dorfbewohner';
const WORLD_ID = 'quellental';
const WIDTH = 28;
const HEIGHT = 26;
/** Upper left corners. */
const TREES = [[10, 2], [20, 3], [13, 4], [20, 11], [0, 4], [2, 15], [8, 17], [13, 14], [20, 19]];
const CLOUDS = [[1, 1], [14, 4], [19, 12], [5, 13], [12, 20]];

/** @typedef {import('./game.js').Direction} Direction */

/** Order of the hero's tiles. @type {Direction[]} */
const HERO_ORDER = ['down', 'up', 'right', 'left'];
/** The first tile keeps the id it had when there was only one. @param {Direction} direction @param {number} index */
const heroTile = (direction, index) => (direction === 'down' && index === 0 ? 'held' : `held-${direction}-${index + 1}`);
const ELDER_TILE = 'dorfaelteste';

/** @param {string} tileId @param {number} count @returns {import('./game.js').Cell} */
const lookAt = (tileId, count) => ({ tilesetId: CHARACTERS_ID, tileId, count, duration: DEFAULT_LOOK_DURATION });
/** @param {Direction} direction */
const walking = (direction) => lookAt(heroTile(direction, 0), heroLooks[direction].length);

/** @returns {import('./game.js').Game} */
export function createExample() {
  const single = [
    ...grass, flowers, path, ...pathEdges, ...water, stone, planks, roof, cliff, door, ...fire,
  ];
  const idOf = (/** @type {Picture} */ picture) => `dorf-${single.indexOf(picture) + 1}`;
  const treeParts = partsOf('baum', tree);
  const cloudParts = partsOf('wolke', cloud);
  const tiles = [
    ...single.map((picture) => ({ id: idOf(picture), pixels: picture.pixels })),
    ...[...treeParts, ...cloudParts].map(({ id, pixels }) => ({ id, pixels })),
  ];
  return {
    id: EXAMPLE_ID,
    name: 'Beispielspiel',
    palette: [...DEFAULT_PALETTE],
    tilesets: [
      { id: TILESET_ID, name: 'Dorf und Wald', usage: 'world', tileWidth: SIZE, tileHeight: SIZE, tiles },
      {
        id: CHARACTERS_ID,
        name: 'Dorfbewohner',
        usage: 'character',
        tileWidth: SIZE,
        tileHeight: 2 * SIZE,
        tiles: [
          ...HERO_ORDER.flatMap((direction) =>
            heroLooks[direction].map((picture, index) => ({ id: heroTile(direction, index), pixels: standing(picture).pixels })),
          ),
          { id: ELDER_TILE, pixels: standing(elder).pixels },
        ],
      },
    ],
    worlds: [createValley(idOf, treeParts, cloudParts)],
    start: { worldId: WORLD_ID, x: 6, y: 8 },
    actors: [
      { id: 'held', name: 'Held', looks: { up: walking('up'), right: walking('right'), down: walking('down'), left: walking('left') } },
      { id: 'dorfaelteste', name: 'Dorfälteste', looks: { up: null, right: null, down: lookAt(ELDER_TILE, 1), left: null } },
    ],
    playerId: 'held',
  };
}

/** @typedef {{ id: string, x: number, y: number, pixels: Uint8Array }} Part  x and y in tiles */

/** Cuts a picture into tiles; empty parts are left out. @param {string} name @param {Picture} picture */
function partsOf(name, picture) {
  /** @type {Part[]} */
  const parts = [];
  for (let y = 0; y < picture.height / SIZE; y++) {
    for (let x = 0; x < picture.width / SIZE; x++) {
      const { pixels } = cut(picture, x * SIZE, y * SIZE, SIZE, SIZE);
      if (pixels.some((slot) => slot !== EMPTY_SLOT)) parts.push({ id: `${name}-${x + 1}-${y + 1}`, x, y, pixels });
    }
  }
  return parts;
}

/**
 * A valley with a house, a pond, trees, a cliff and a campfire.
 * @param {(picture: Picture) => string} idOf id of a single tile
 * @param {Part[]} treeParts
 * @param {Part[]} cloudParts
 * @returns {import('./game.js').World}
 */
function createValley(idOf, treeParts, cloudParts) {
  const layer = (id, name, fields = {}) => ({
    id, name, opacity: 100, driftX: 0, driftY: 0, cells: Array(WIDTH * HEIGHT).fill(null), ...fields,
  });
  const [ground, objects, tops, clouds] = [
    layer('boden', 'Boden'), layer('objekte', 'Objekte'), layer('wipfel', 'Wipfel'),
    layer('wolken', 'Wolken', { opacity: 50, driftX: 6 }),
  ];
  const blocked = new Uint8Array(WIDTH * HEIGHT);

  /** Equal cells share one object. @type {Map<string, import('./game.js').Cell>} */
  const cells = new Map();
  function put({ cells: target }, x, y, tileId, count = 1) {
    if (!cells.has(tileId)) cells.set(tileId, { tilesetId: TILESET_ID, tileId, count, duration: DEFAULT_DURATION });
    target[y * WIDTH + x] = cells.get(tileId);
  }
  const block = (x, y) => (blocked[y * WIDTH + x] = 1);

  const [north, south, west, east] = pathEdges;
  const groundAt = (x, y) => {
    if (y === 9) return x === 5 || x === 6 ? path : north;
    if (y === 10) return south;
    if (y >= 6 && y < 9 && (x === 5 || x === 6)) return x === 5 ? west : east;
    return (x * 7 + y * 5) % 11 === 3 ? flowers : grass[(x * 3 + y * 7) % 3];
  };
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      if (x >= 16 && x < 20 && y >= 3 && y < 8) {
        put(ground, x, y, idOf(water[0]), water.length);
        block(x, y);
      } else {
        put(ground, x, y, idOf(groundAt(x, y)));
      }
    }
  }
  for (let x = 3; x < 9; x++) {
    for (let y = 2; y < 5; y++) put(tops, x, y, idOf(roof));
    put(objects, x, 5, idOf(x === 5 ? door : stone));
    block(x, 3);
    block(x, 4);
    if (x !== 5) block(x, 5);
  }
  for (let x = 0; x < 14; x++) {
    put(objects, x, 12, idOf(cliff));
    block(x, 12);
  }
  put(objects, 11, 7, idOf(fire[0]), fire.length);
  block(11, 7);
  for (const [left, top] of TREES) {
    for (const { id, x, y } of treeParts) put(y === 3 ? objects : tops, left + x, top + y, id);
    block(left + 1, top + 3);
  }
  for (const [left, top] of CLOUDS) for (const { id, x, y } of cloudParts) put(clouds, left + x, top + y, id);

  return {
    id: WORLD_ID, name: 'Quellental', width: WIDTH, height: HEIGHT, cellWidth: SIZE, cellHeight: SIZE,
    layers: [ground, objects, tops, clouds], characterLayerId: objects.id, blocked,
  };
}

/** Places a figure at the bottom centre of a character tile, one row above the edge, so that its shadow shows. @param {Picture} figure */
const standing = (figure) =>
  paint(SIZE, 2 * SIZE, (pen) =>
    pen.draw(figure, Math.ceil((SIZE - figure.width) / 2), 2 * SIZE - 1 - figure.height),
  );

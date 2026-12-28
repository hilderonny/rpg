// The supplied example game. It has a fixed id, so that its file replaces it on another device.
import { elder, hero } from '../art/characters.js';
import { cut, paint } from '../art/picture.js';
import { fire, flowers, grass, path, pathEdges, planks, roof, stone, tree, water } from '../art/world.js';
import { DEFAULT_PALETTE, EMPTY_SLOT } from './palette.js';

/** @typedef {import('../art/picture.js').Picture} Picture */

export const EXAMPLE_ID = 'beispielspiel';

const SIZE = 16;

/** @returns {import('./game.js').Game} */
export function createExample() {
  const single = [...grass, flowers, path, ...pathEdges, ...water, stone, planks, roof, ...fire];
  const worldTiles = single.map((picture, index) => ({ id: `dorf-${index + 1}`, pixels: picture.pixels }));
  const cells = [];
  for (let y = 0; y < tree.height / SIZE; y++) {
    for (let x = 0; x < tree.width / SIZE; x++) {
      const { pixels } = cut(tree, x * SIZE, y * SIZE, SIZE, SIZE);
      if (pixels.every((slot) => slot === EMPTY_SLOT)) continue;
      const tileId = `baum-${x + 1}-${y + 1}`;
      worldTiles.push({ id: tileId, pixels });
      cells.push({ x, y, tileId });
    }
  }
  return {
    id: EXAMPLE_ID,
    name: 'Beispielspiel',
    palette: [...DEFAULT_PALETTE],
    tilesets: [
      { id: 'dorf-und-wald', name: 'Dorf und Wald', usage: 'world', tileWidth: SIZE, tileHeight: SIZE, tiles: worldTiles },
      {
        id: 'dorfbewohner',
        name: 'Dorfbewohner',
        usage: 'character',
        tileWidth: SIZE,
        tileHeight: 2 * SIZE,
        tiles: [
          { id: 'held', pixels: standing(hero).pixels },
          { id: 'dorfaelteste', pixels: standing(elder).pixels },
        ],
      },
    ],
    stamps: [
      {
        id: 'grosser-baum',
        name: 'Großer Baum',
        tilesetId: 'dorf-und-wald',
        width: tree.width / SIZE,
        height: tree.height / SIZE,
        cells,
      },
    ],
  };
}

/** Places a figure at the bottom centre of a character tile. @param {Picture} figure */
const standing = (figure) =>
  paint(SIZE, 2 * SIZE, (pen) =>
    pen.draw(figure, Math.ceil((SIZE - figure.width) / 2), 2 * SIZE - figure.height),
  );

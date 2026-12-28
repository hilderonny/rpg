// Tilesets, tiles, stamps and palette of a game. Every function returns a new game.
import { cleanName } from './game.js';
import { copy, createImage, isEmpty, paste } from './paint.js';

/** @typedef {import('./game.js').Game} Game */
/** @typedef {import('./game.js').NewId} NewId */
/** @typedef {import('./game.js').Stamp} Stamp */
/** @typedef {import('./game.js').Tile} Tile */
/** @typedef {import('./game.js').Tileset} Tileset */
/** @typedef {import('./paint.js').Image} Image */
/** @typedef {{ tiles: Tile[], stamps: Stamp[], palette: string[] }} Part  what undo restores for one tileset */

/** Suggested tile size per usage: [width, height]. */
export const SUGGESTED_SIZE = Object.freeze({ world: [16, 16], character: [16, 32] });

/** @param {Game} game @param {string} id @returns {Tileset} */
const tilesetOf = (game, id) => /** @type {Tileset} */ (game.tilesets.find((tileset) => tileset.id === id));

/** @param {Game} game @param {string} id @param {(tiles: Tile[]) => Tile[]} change @returns {Game} */
const changeTiles = (game, id, change) => ({
  ...game,
  tilesets: game.tilesets.map((tileset) => (tileset.id === id ? { ...tileset, tiles: change(tileset.tiles) } : tileset)),
});

/** @param {Tile} tile @param {Tileset} tileset @returns {Image} */
export const tileImage = (tile, { tileWidth, tileHeight }) => ({ width: tileWidth, height: tileHeight, pixels: tile.pixels });

// Tilesets

/**
 * A tileset with one empty tile.
 * @param {Pick<Tileset, 'name'|'usage'|'tileWidth'|'tileHeight'>} fields
 * @param {NewId} newId
 * @returns {Tileset}
 */
export function createTileset({ name, usage, tileWidth, tileHeight }, newId) {
  const { pixels } = createImage(tileWidth, tileHeight);
  return { id: newId(), name: cleanName(name), usage, tileWidth, tileHeight, tiles: [{ id: newId(), pixels }] };
}

/** @param {Game} game @param {Tileset} tileset @returns {Game} */
export const addTileset = (game, tileset) => ({ ...game, tilesets: [...game.tilesets, tileset] });

/** @param {Game} game @param {string} id @param {string} name @returns {Game} */
export const renameTileset = (game, id, name) => ({
  ...game,
  tilesets: game.tilesets.map((tileset) => (tileset.id === id ? { ...tileset, name: cleanName(name) } : tileset)),
});

/** Its stamps go with it. @param {Game} game @param {string} id @returns {Game} */
export const removeTileset = (game, id) => ({
  ...game,
  tilesets: game.tilesets.filter((tileset) => tileset.id !== id),
  stamps: game.stamps.filter((stamp) => stamp.tilesetId !== id),
});

/** @param {Game} game @param {string} tilesetId */
export const stampsOf = (game, tilesetId) => game.stamps.filter((stamp) => stamp.tilesetId === tilesetId);

// Tiles

/** Appends an empty tile. @param {Game} game @param {string} tilesetId @param {string} tileId @returns {Game} */
export function addTile(game, tilesetId, tileId) {
  const { tileWidth, tileHeight } = tilesetOf(game, tilesetId);
  return changeTiles(game, tilesetId, (tiles) => [...tiles, { id: tileId, pixels: createImage(tileWidth, tileHeight).pixels }]);
}

/** Puts a copy right behind the original. @param {Game} game @param {string} tilesetId @param {string} tileId @param {string} copyId @returns {Game} */
export const duplicateTile = (game, tilesetId, tileId, copyId) =>
  changeTiles(game, tilesetId, (tiles) =>
    tiles.flatMap((tile) => (tile.id === tileId ? [tile, { id: copyId, pixels: tile.pixels }] : [tile])),
  );

/** Stamps lose the tile; a stamp without tiles goes too. @param {Game} game @param {string} tilesetId @param {string} tileId @returns {Game} */
export function removeTile(game, tilesetId, tileId) {
  const used = new Set(stampsWithTile(game, tilesetId, tileId));
  return {
    ...changeTiles(game, tilesetId, (tiles) => tiles.filter((tile) => tile.id !== tileId)),
    stamps: game.stamps
      .map((stamp) => (used.has(stamp) ? { ...stamp, cells: stamp.cells.filter((cell) => cell.tileId !== tileId) } : stamp))
      .filter((stamp) => stamp.cells.length),
  };
}

/** @param {Game} game @param {string} tilesetId @param {string} tileId */
export const stampsWithTile = (game, tilesetId, tileId) =>
  stampsOf(game, tilesetId).filter((stamp) => stamp.cells.some((cell) => cell.tileId === tileId));

/** @param {Game} game @param {string} tilesetId @param {string} tileId @param {number} gap 0 = before the first tile, 1 = behind it, … @returns {Game} */
export const moveTile = (game, tilesetId, tileId, gap) =>
  changeTiles(game, tilesetId, (tiles) => {
    const from = tiles.findIndex((tile) => tile.id === tileId);
    const others = tiles.filter((tile) => tile.id !== tileId);
    others.splice(gap > from ? gap - 1 : gap, 0, tiles[from]);
    return others;
  });

/** @param {Game} game @param {string} tilesetId @param {string} tileId @param {Uint8Array} pixels @returns {Game} */
export const paintTile = (game, tilesetId, tileId, pixels) =>
  changeTiles(game, tilesetId, (tiles) => tiles.map((tile) => (tile.id === tileId ? { ...tile, pixels } : tile)));

// Palette

/** @param {Game} game @param {number} slot @param {string} color '#rrggbbaa' @returns {Game} */
export const setColor = (game, slot, color) => ({ ...game, palette: game.palette.with(slot, color) });

/** Number of tiles in the whole game that use a slot. @param {Game} game @param {number} slot */
export const countTilesWithSlot = (game, slot) =>
  game.tilesets.flatMap((tileset) => tileset.tiles).filter((tile) => tile.pixels.includes(slot)).length;

// Large motifs and stamps

/** Cuts a motif into tiles; empty parts are left out. @param {Image} motif @param {Tileset} tileset */
export function cutMotif(motif, { tileWidth, tileHeight }) {
  const parts = [];
  for (let y = 0; y < motif.height / tileHeight; y++) {
    for (let x = 0; x < motif.width / tileWidth; x++) {
      const part = copy(motif, { x: x * tileWidth, y: y * tileHeight, width: tileWidth, height: tileHeight });
      if (!isEmpty(part)) parts.push({ x, y, pixels: part.pixels });
    }
  }
  return parts;
}

/** The motif of a stamp. @param {Stamp} stamp @param {Tileset} tileset */
export function joinStamp(stamp, tileset) {
  const tiles = new Map(tileset.tiles.map((tile) => [tile.id, tile]));
  return stamp.cells.reduce((motif, { x, y, tileId }) => {
    const tile = /** @type {Tile} */ (tiles.get(tileId));
    return paste(motif, tileImage(tile, tileset), { x: x * tileset.tileWidth, y: y * tileset.tileHeight });
  }, createImage(stamp.width * tileset.tileWidth, stamp.height * tileset.tileHeight));
}

/**
 * Saves a motif as a stamp. A stamp with the same id is updated: its tiles are repainted in place, new parts
 * become new tiles, the tiles of emptied parts stay in the tileset.
 * @param {Game} game
 * @param {{ id: string, name: string, tilesetId: string, motif: Image }} content
 * @param {NewId} newId
 * @returns {Game}
 */
export function saveStamp(game, { id, name, tilesetId, motif }, newId) {
  const tileset = tilesetOf(game, tilesetId);
  const old = game.stamps.find((stamp) => stamp.id === id);
  /** @type {Map<string, Uint8Array>} */
  const repainted = new Map();
  /** @type {Tile[]} */
  const added = [];
  const cells = cutMotif(motif, tileset).map(({ x, y, pixels }) => {
    let tileId = old?.cells.find((cell) => cell.x === x && cell.y === y)?.tileId;
    if (tileId && !repainted.has(tileId)) {
      repainted.set(tileId, pixels);
    } else {
      tileId = newId();
      added.push({ id: tileId, pixels });
    }
    return { x, y, tileId };
  });
  const stamp = {
    id,
    name: cleanName(name),
    tilesetId,
    width: motif.width / tileset.tileWidth,
    height: motif.height / tileset.tileHeight,
    cells,
  };
  return {
    ...changeTiles(game, tilesetId, (tiles) => [
      ...tiles.map((tile) => ({ ...tile, pixels: repainted.get(tile.id) ?? tile.pixels })),
      ...added,
    ]),
    stamps: old ? game.stamps.map((entry) => (entry === old ? stamp : entry)) : [...game.stamps, stamp],
  };
}

/** @param {Game} game @param {string} id @param {string} name @returns {Game} */
export const renameStamp = (game, id, name) => ({
  ...game,
  stamps: game.stamps.map((stamp) => (stamp.id === id ? { ...stamp, name: cleanName(name) } : stamp)),
});

/** Its tiles stay. @param {Game} game @param {string} id @returns {Game} */
export const removeStamp = (game, id) => ({ ...game, stamps: game.stamps.filter((stamp) => stamp.id !== id) });

// Undo

/** @param {Game} game @param {string} tilesetId @returns {Part} */
export const partOf = (game, tilesetId) => ({
  tiles: tilesetOf(game, tilesetId).tiles,
  stamps: stampsOf(game, tilesetId),
  palette: game.palette,
});

/**
 * Turns one part into another. Names, other tilesets and colours changed elsewhere since then stay.
 * @param {Game} game
 * @param {string} tilesetId
 * @param {Part} from
 * @param {Part} to
 * @returns {Game}
 */
export const replacePart = (game, tilesetId, from, to) => ({
  ...changeTiles(game, tilesetId, () => to.tiles),
  stamps: [...game.stamps.filter((stamp) => stamp.tilesetId !== tilesetId), ...to.stamps],
  palette: game.palette.map((color, slot) => (color === from.palette[slot] ? to.palette[slot] : color)),
});

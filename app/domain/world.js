// Worlds, their layers and cells. Every function returns a new game; cells are never modified, only replaced.
import { tilesInTurn } from './animation.js';
import { MAX_WORLD_SIZE, cleanName, copyName } from './game.js';
import { changeEntry, moveEntry } from './list.js';
import { contains, linePoints } from './paint.js';

/** @typedef {import('./game.js').Cell} Cell */
/** @typedef {import('./game.js').Game} Game */
/** @typedef {import('./game.js').Layer} Layer */
/** @typedef {import('./game.js').NewId} NewId */
/** @typedef {import('./game.js').World} World */
/** @typedef {{ left: number, top: number, right: number, bottom: number }} Sides  fields to add, negative: to remove */

// An open dialog can refer to something that another window has deleted meanwhile: then nothing changes.

/** @param {Game} game @param {string} id */
const worldOf = (game, id) => game.worlds.find((world) => world.id === id);

/** @param {Game} game @param {string} id @param {(world: World) => World} change @returns {Game} */
const changeWorld = (game, id, change) => ({ ...game, worlds: changeEntry(game.worlds, id, change) });

// Worlds

/** @param {string} name @param {number} size number of cells @param {NewId} newId @returns {Layer} */
const createLayer = (name, size, newId) => ({
  id: newId(), name: cleanName(name), opacity: 100, driftX: 0, driftY: 0, cells: Array(size).fill(null),
});

/**
 * @param {Pick<World, 'name'|'width'|'height'|'cellWidth'|'cellHeight'>} fields
 * @param {NewId} newId
 * @returns {World}
 */
export function createWorld({ name, width, height, cellWidth, cellHeight }, newId) {
  const id = newId();
  const layers = ['Boden', 'Objekte', 'Wipfel'].map((layer) => createLayer(layer, width * height, newId));
  return {
    id, name: cleanName(name), width, height, cellWidth, cellHeight, layers, characterLayerId: layers[1].id,
    blocked: new Uint8Array(width * height),
  };
}

/** @param {Game} game @param {World} world @returns {Game} */
export const addWorld = (game, world) => ({ ...game, worlds: [...game.worlds, world] });

/** @param {Game} game @param {string} id @param {string} name @returns {Game} */
export const renameWorld = (game, id, name) => changeWorld(game, id, (world) => ({ ...world, name: cleanName(name) }));

/** Puts a copy right behind the original. @param {Game} game @param {string} id @param {string} copyId @returns {Game} */
export const duplicateWorld = (game, id, copyId) => ({
  ...game,
  worlds: game.worlds.flatMap((world) => (world.id === id ? [world, { ...world, id: copyId, name: copyName(world.name) }] : [world])),
});

/** @param {Game} game @param {string} id @returns {Game} */
export const removeWorld = (game, id) => ({
  ...game,
  worlds: game.worlds.filter((world) => world.id !== id),
  start: game.start?.worldId === id ? null : game.start,
});

/**
 * Everything keeps its place in the picture; a start point outside is dropped.
 * @param {Game} game
 * @param {string} id
 * @param {Sides} sides
 * @returns {Game}
 */
export function resizeWorld(game, id, { left, top, right, bottom }) {
  const world = worldOf(game, id);
  if (!world) return game;
  const width = world.width + left + right;
  const height = world.height + top + bottom;
  if (Math.min(width, height) < 1 || Math.max(width, height) > MAX_WORLD_SIZE) return game;
  /** @template {ArrayLike<any>} T @param {T} source @param {T} target */
  const move = (source, target) => {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const from = { x: x - left, y: y - top };
        if (contains(world, from)) target[y * width + x] = source[from.y * world.width + from.x];
      }
    }
    return target;
  };
  const size = width * height;
  let { start } = game;
  if (start?.worldId === id) {
    start = { worldId: id, x: start.x + left, y: start.y + top };
    if (!contains({ width, height }, start)) start = null;
  }
  return {
    ...changeWorld(game, id, () => ({
      ...world,
      width,
      height,
      layers: world.layers.map((layer) => ({ ...layer, cells: move(layer.cells, Array(size).fill(null)) })),
      blocked: move(world.blocked, new Uint8Array(size)),
    })),
    start,
  };
}

/** Cells with a tile on any layer, or blocked, that resizing would cut off. @param {World} world @param {Sides} sides */
export function countLostCells(world, { left, top, right, bottom }) {
  const isLost = (x, y) => x < -left || y < -top || x >= world.width + right || y >= world.height + bottom;
  const isUsed = (at) => world.blocked[at] === 1 || world.layers.some(({ cells }) => cells[at] !== null);
  let count = 0;
  for (let at = 0; at < world.blocked.length; at++) {
    if (isLost(at % world.width, Math.floor(at / world.width)) && isUsed(at)) count++;
  }
  return count;
}

/** Resizing would cut off the cell with the flag. @param {Game} game @param {string} id @param {Sides} sides */
export const losesStart = (game, id, sides) => game.start !== null && resizeWorld(game, id, sides).start === null;

// Layers

/** @param {Game} game @param {string} worldId @param {string} belowId the new layer lies directly above this one @param {string} name @param {NewId} newId @returns {Game} */
export const addLayer = (game, worldId, belowId, name, newId) =>
  changeWorld(game, worldId, (world) => ({
    ...world,
    layers: world.layers.flatMap((layer) =>
      layer.id === belowId ? [layer, createLayer(name, world.width * world.height, newId)] : [layer],
    ),
  }));

/**
 * Exactly one layer carries the characters: another one can take over, and that one stands still.
 * @param {Game} game
 * @param {string} worldId
 * @param {string} layerId
 * @param {Pick<Layer, 'name'|'opacity'|'driftX'|'driftY'> & { carriesCharacters: boolean }} fields
 * @returns {Game}
 */
export const editLayer = (game, worldId, layerId, { name, opacity, driftX, driftY, carriesCharacters }) =>
  changeWorld(game, worldId, (world) => {
    if (!world.layers.some((layer) => layer.id === layerId)) return world;
    const characterLayerId = carriesCharacters ? layerId : world.characterLayerId;
    const drift = characterLayerId === layerId ? { driftX: 0, driftY: 0 } : { driftX, driftY };
    return {
      ...world,
      characterLayerId,
      layers: changeEntry(world.layers, layerId, (layer) => ({ ...layer, name: cleanName(name), opacity, ...drift })),
    };
  });

/** @param {Game} game @param {string} worldId @param {string} layerId @param {number} gap 0 = below the lowest layer @returns {Game} */
export const moveLayer = (game, worldId, layerId, gap) =>
  changeWorld(game, worldId, (world) => ({ ...world, layers: moveEntry(world.layers, layerId, gap) }));

/** The layer of the characters stays. @param {Game} game @param {string} worldId @param {string} layerId @returns {Game} */
export const removeLayer = (game, worldId, layerId) =>
  worldOf(game, worldId)?.characterLayerId === layerId
    ? game
    : changeWorld(game, worldId, (world) => ({ ...world, layers: world.layers.filter((layer) => layer.id !== layerId) }));

// Cells

/** @param {Cell|null} a @param {Cell|null} b */
const sameCell = (a, b) =>
  a === b ||
  Boolean(a && b && a.tileId === b.tileId && a.tilesetId === b.tilesetId && a.count === b.count && a.duration === b.duration);

/**
 * Paints a line without gaps through all points; what lies outside is ignored.
 * @param {Game} game
 * @param {string} worldId
 * @param {string} layerId
 * @param {import('./paint.js').Point[]} points
 * @param {Cell|null} cell null empties
 * @returns {Game} the same one if nothing changes
 */
export function paintCells(game, worldId, layerId, points, cell) {
  const world = worldOf(game, worldId);
  const layer = world?.layers.find((entry) => entry.id === layerId);
  if (!layer) return game;
  const cells = layer.cells.slice();
  let isPainted = false;
  for (const point of linePoints(points)) {
    const at = point.y * world.width + point.x;
    if (!contains(world, point) || sameCell(cells[at], cell)) continue;
    cells[at] = cell;
    isPainted = true;
  }
  if (!isPainted) return game;
  return changeWorld(game, worldId, () => ({ ...world, layers: changeEntry(world.layers, layerId, () => ({ ...layer, cells })) }));
}

/**
 * Closes or opens the cells on a line without gaps through all points (decision 0048).
 * @param {Game} game
 * @param {string} worldId
 * @param {import('./paint.js').Point[]} points
 * @param {boolean} isBlocked
 * @returns {Game} the same one if nothing changes
 */
export function paintBlocked(game, worldId, points, isBlocked) {
  const world = worldOf(game, worldId);
  if (!world) return game;
  const value = isBlocked ? 1 : 0;
  const cells = [...linePoints(points)].filter((point) => contains(world, point)).map(({ x, y }) => y * world.width + x);
  if (cells.every((at) => world.blocked[at] === value)) return game;
  const blocked = world.blocked.slice();
  for (const at of cells) blocked[at] = value;
  return changeWorld(game, worldId, () => ({ ...world, blocked }));
}

// Tiles in worlds

/** @param {World} world @param {(cell: Cell) => boolean} matches */
const hasCell = (world, matches) => world.layers.some(({ cells }) => cells.some((cell) => cell !== null && matches(cell)));

/** @param {World[]} worlds @param {string} tilesetId @param {string} [tileId] without: any tile of the tileset */
export const worldsWithTile = (worlds, tilesetId, tileId) => worlds.filter((world) => hasCell(world, showsTile(tilesetId, tileId)));

/** Cells with the tile become empty. @param {World[]} worlds @param {string} tilesetId @param {string} [tileId] without: any tile of the tileset @returns {World[]} */
export function emptyCells(worlds, tilesetId, tileId) {
  const matches = showsTile(tilesetId, tileId);
  return worlds.map((world) =>
    hasCell(world, matches)
      ? {
          ...world,
          layers: world.layers.map((layer) => ({ ...layer, cells: layer.cells.map((cell) => (cell && matches(cell) ? null : cell)) })),
        }
      : world,
  );
}

/** @returns {(cell: Cell) => boolean} */
const showsTile = (tilesetId, tileId) => (cell) =>
  cell.tilesetId === tilesetId && (tileId === undefined || cell.tileId === tileId);

/**
 * Worlds with an animation that shows other tiles after a change of the tileset.
 * @param {Game} before
 * @param {Game} after
 * @param {string} tilesetId
 * @returns {World[]}
 */
export function worldsWithChangedAnimation(before, after, tilesetId) {
  const [old, now] = [before, after].map((game) => game.tilesets.find((tileset) => tileset.id === tilesetId)?.tiles ?? []);
  /** @type {Map<Cell, boolean>} */
  const known = new Map();
  return before.worlds.filter((world) =>
    hasCell(world, (cell) => {
      if (cell.tilesetId !== tilesetId || cell.count === 1) return false;
      if (!known.has(cell)) {
        const shown = tilesInTurn(cell, now);
        known.set(cell, shown.length > 0 && shown.join() !== tilesInTurn(cell, old).join());
      }
      return /** @type {boolean} */ (known.get(cell));
    }),
  );
}

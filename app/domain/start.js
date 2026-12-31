// Where a game begins: at the flag, else near the middle of a world.
import { contains } from './paint.js';
import { solidCells } from './template.js';

/** @typedef {import('./game.js').Game} Game */
/** @typedef {import('./game.js').World} World */
/** @typedef {import('./game.js').Direction} Direction */
/** @typedef {import('./paint.js').Point} Point */

/** Only free cells take the flag. @param {Game} game @param {string} worldId @param {Point} cell */
export function canStartAt(game, worldId, cell) {
  const world = game.worlds.find((entry) => entry.id === worldId);
  if (!world || !contains(world, cell)) return false;
  const at = cell.y * world.width + cell.x;
  return !world.blocked[at] && !solidCells(game, world).has(at);
}

/** @param {Game} game @returns {Direction} where the player looks at the flag; without one as its character begins */
export const startFacing = ({ start, actors, playerId }) => start?.facing ?? actors.find(({ id }) => id === playerId)?.facing ?? 'down';

/** The direction stays. @param {Game} game @param {string} worldId @param {Point} cell @returns {Game} the same one if nothing changes */
export function setStart(game, worldId, { x, y }) {
  const { start } = game;
  if (!canStartAt(game, worldId, { x, y }) || (start?.worldId === worldId && start.x === x && start.y === y)) return game;
  return { ...game, start: { worldId, x, y, facing: startFacing(game) } };
}

/** Only with a flag. @param {Game} game @param {Direction} facing @returns {Game} the same one if nothing changes */
export const turnStart = (game, facing) =>
  !game.start || game.start.facing === facing ? game : { ...game, start: { ...game.start, facing } };

/** The free cell nearest to the middle; the middle itself if all are blocked. @param {World} world @param {Set<number>} [solid] cells that objects and characters block @returns {Point} */
export function middleOf({ width, height, blocked }, solid = new Set()) {
  let best = { x: Math.floor((width - 1) / 2), y: Math.floor((height - 1) / 2) };
  let least = Infinity;
  blocked.forEach((isBlocked, at) => {
    if (isBlocked || solid.has(at)) return;
    const [x, y] = [at % width, Math.floor(at / width)];
    const distance = (x - (width - 1) / 2) ** 2 + (y - (height - 1) / 2) ** 2;
    if (distance < least) [best, least] = [{ x, y }, distance];
  });
  return best;
}

/**
 * @param {Game} game
 * @param {string} [worldId] world to begin in without a flag, else the first one
 * @returns {{ world: World, facing: Direction } & Point | null} null without a world
 */
export function startOf(game, worldId) {
  const { worlds, start } = game;
  const facing = startFacing(game);
  const marked = start && worlds.find((world) => world.id === start.worldId);
  if (marked) return { world: marked, x: start.x, y: start.y, facing };
  const world = worlds.find((entry) => entry.id === worldId) ?? worlds[0];
  return world ? { world, ...middleOf(world, solidCells(game, world)), facing } : null;
}

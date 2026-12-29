// How characters move: field by field (decision 0013), on the layer of the characters.
import { contains } from './paint.js';

/** @typedef {import('./game.js').World} World */
/** @typedef {import('./game.js').Direction} Direction */
/**
 * x and y stay the cell that a step leaves until it is finished. step: the cell it leads to, progress 0 to 1.
 * rest: seconds of a step that do not fill a tick yet. walked: milliseconds spent in steps so far; it survives a stop, so that
 * single steps alternate the feet.
 * @typedef {{ x: number, y: number, facing: Direction, step: { x: number, y: number, progress: number }|null, rest: number, walked: number }} Mover
 */

/** Seconds per cell. */
export const STEP_TIME = 0.25;
/** Fixed time step, so that the result does not depend on the frame rate. */
const TICK = 1 / 60;
/** After whole ticks, so that rounding errors do not add up. @param {number} walked */
const afterTick = (walked) => ((Math.round((walked * 60) / 1000) + 1) * 1000) / 60;
const PRECISION = 1e-6;

/** @type {Record<Direction, import('./paint.js').Point>} */
const WAYS = { up: { x: 0, y: -1 }, right: { x: 1, y: 0 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 } };

/** @param {import('./paint.js').Point} cell @returns {Mover} */
export const standAt = ({ x, y }) => ({ x, y, facing: 'down', step: null, rest: 0, walked: 0 });

/** The target lies in the world and is not blocked. @param {World} world @param {number} x @param {number} y @param {Direction} direction */
export function canStep(world, x, y, direction) {
  const target = { x: x + WAYS[direction].x, y: y + WAYS[direction].y };
  return contains(world, target) && !world.blocked[target.y * world.width + target.x];
}

/** Starts a step, or only turns if the way is closed. @param {World} world @param {Mover} mover @param {Direction|null} wanted @returns {Mover} */
function begin(world, mover, wanted) {
  if (!wanted) return mover;
  const { x, y } = mover;
  const step = canStep(world, x, y, wanted) ? { x: x + WAYS[wanted].x, y: y + WAYS[wanted].y, progress: 0 } : null;
  return { ...mover, facing: wanted, step };
}

/**
 * Lets time pass. A direction held on leads from one cell to the next without a pause.
 * A mover that stands afterwards has taken notice of the wanted direction.
 * @param {World} world
 * @param {Mover} mover
 * @param {Direction|null} wanted
 * @param {number} seconds
 * @returns {Mover}
 */
export function advance(world, mover, wanted, seconds) {
  let now = mover.step ? mover : begin(world, mover, wanted);
  let rest = now.rest + seconds;
  while (now.step && rest > TICK - PRECISION) {
    rest -= TICK;
    const { x, y } = now.step;
    const progress = now.step.progress + TICK / STEP_TIME;
    const walked = afterTick(now.walked);
    now = progress < 1 - PRECISION
      ? { ...now, step: { x, y, progress }, walked }
      : begin(world, { ...now, x, y, step: null, walked }, wanted);
  }
  return { ...now, rest: now.step ? Math.max(0, rest) : 0 };
}

/** A step was started between the two states. @param {Mover} before @param {Mover} after */
export const hasSetOff = (before, after) =>
  after.step !== null && (before.step === null || after.x !== before.x || after.y !== before.y);

/** Where the mover is seen, in cells with fractions. @param {Mover} mover */
export function placeOf({ x, y, step, rest }) {
  if (!step) return { x, y };
  const part = Math.min(1, step.progress + rest / STEP_TIME);
  return { x: x + (step.x - x) * part, y: y + (step.y - y) * part };
}

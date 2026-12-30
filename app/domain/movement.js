// How characters and objects move: field by field (decision 0013), in fixed time steps. What stops them is passed in.
/** @typedef {import('./game.js').Direction} Direction */
/** @typedef {import('./paint.js').Point} Point */
/**
 * A movement that nobody steers, over one or more cells. progress: 0 to 1 within a cell. stepTime: seconds per cell.
 * from: the cell where it began. way: as wanted by the block.
 * @typedef {{ direction: Direction, way: import('./game.js').Way, cellsLeft: number, progress: number, stepTime: number, from: Point }} Motion
 */
/** x and y stay the cell that is being left until the next one is reached. @typedef {{ x: number, y: number, motion: Motion|null }} Body */
/**
 * step: the cell to which the player walks, progress 0 to 1. walked: milliseconds spent moving so far; it survives a stop, so that
 * single steps alternate the feet.
 * @typedef {Body & { facing: Direction, step: { x: number, y: number, progress: number }|null, walked: number }} Mover
 */
/** @typedef {(cell: Point) => boolean} IsFree */

/** Seconds per cell when walking. */
export const STEP_TIME = 0.25;
/** Fixed time step, so that the result does not depend on the frame rate. */
export const TICK = 1 / 60;
export const PRECISION = 1e-6;
/** Whole time steps, at least one. @param {number} duration milliseconds */
export const ticksOf = (duration) => Math.max(1, Math.round(duration / 1000 / TICK));
/** After whole ticks, so that rounding errors do not add up. @param {number} walked */
const afterTick = (walked) => ((Math.round((walked * 60) / 1000) + 1) * 1000) / 60;

/** @type {Record<Direction, Point>} */
const WAYS = { up: { x: 0, y: -1 }, right: { x: 1, y: 0 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 } };

/** @param {Point} cell @param {Direction} direction @returns {Point} */
export const nextCell = ({ x, y }, direction) => ({ x: x + WAYS[direction].x, y: y + WAYS[direction].y });

/** @param {Point} cell @returns {Mover} */
export const standAt = ({ x, y }) => ({ x, y, facing: 'down', step: null, motion: null, walked: 0 });

/** @param {Mover} mover */
export const isStanding = ({ step, motion }) => step === null && motion === null;

/** Starts a step, or only turns if the way is closed. @param {Mover} mover @param {Direction} wanted @param {IsFree} isFree @returns {Mover} */
export function startStep(mover, wanted, isFree) {
  const target = nextCell(mover, wanted);
  return { ...mover, facing: wanted, step: isFree(target) ? { ...target, progress: 0 } : null };
}

/** One tick of a step. @param {Mover} mover @returns {Mover} */
export function tickStep(mover) {
  if (!mover.step) return mover;
  const { x, y } = mover.step;
  const progress = mover.step.progress + TICK / STEP_TIME;
  const walked = afterTick(mover.walked);
  return progress < 1 - PRECISION ? { ...mover, step: { x, y, progress }, walked } : { ...mover, x, y, step: null, walked };
}

/**
 * Starts a movement; without a way nothing happens.
 * @template {Body} T
 * @param {T} body
 * @param {{ direction: Direction, way?: import('./game.js').Way, count: number, duration: number }} move cells, milliseconds in total
 * @param {IsFree} isFree
 * @returns {T}
 */
export const startMotion = (body, { direction, way = direction, count, duration }, isFree) =>
  isFree(nextCell(body, direction))
    ? { ...body, motion: { direction, way, cellsLeft: count, progress: 0, stepTime: duration / 1000 / count, from: { x: body.x, y: body.y } } }
    : body;

/** One tick of a movement; it can lead through several cells. An obstacle ends it. @template {Body} T @param {T} body @param {IsFree} isFree @returns {T} */
export function tickMotion(body, isFree) {
  if (!body.motion) return body;
  let { x, y } = body;
  let { cellsLeft, progress } = body.motion;
  const { direction, stepTime } = body.motion;
  progress += TICK / stepTime;
  while (progress > 1 - PRECISION) {
    ({ x, y } = nextCell({ x, y }, direction));
    cellsLeft--;
    if (cellsLeft === 0 || !isFree(nextCell({ x, y }, direction))) return { ...body, x, y, motion: null };
    progress = Math.max(0, progress - 1);
  }
  return { ...body, x, y, motion: { ...body.motion, cellsLeft, progress } };
}

/** Someone who is moved by a block: the legs go on. @template {{ walked: number }} T @param {T} mover @returns {T} */
export const withWalkingTick = (mover) => ({ ...mover, walked: afterTick(mover.walked) });

/** The cells that a body takes: the one it leaves and the one it enters. @param {Body & { step?: Mover['step'] }} body @returns {Point[]} */
export function cellsOf(body) {
  if (body.motion) return [body, nextCell(body, body.motion.direction)];
  return body.step ? [body, body.step] : [body];
}

/** The cell where a body stands or to which it goes. @param {Body & { step?: Mover['step'] }} body @returns {Point} */
export const goalOf = (body) => /** @type {Point} */ (cellsOf(body).at(-1));

/**
 * The two directions that lead to another cell, the one with the longer distance first, at the same distance the horizontal one.
 * @param {Point} from
 * @param {Point} to
 * @returns {Direction[]} without those that have no distance
 */
export function waysTo(from, to) {
  const [x, y] = [to.x - from.x, to.y - from.y];
  /** @type {[Direction, number][]} */
  const ways = [[x < 0 ? 'left' : 'right', Math.abs(x)], [y < 0 ? 'up' : 'down', Math.abs(y)]];
  return ways.filter(([, distance]) => distance > 0).sort((a, b) => b[1] - a[1]).map(([way]) => way);
}

/** A step was started between the two states. @param {Mover} before @param {Mover} after */
export const hasSetOff = (before, after) =>
  after.step !== null && (before.step === null || after.x !== before.x || after.y !== before.y);

/** Where a body is seen, in cells with fractions. @param {Body & { step?: Mover['step'] }} body @param {number} rest seconds that do not fill a tick yet @returns {Point} */
export function placeOf(body, rest) {
  const { x, y, motion, step } = body;
  if (!motion && !step) return { x, y };
  const target = motion ? nextCell(body, motion.direction) : /** @type {Point} */ (step);
  const part = motion ? motion.progress + rest / motion.stepTime : /** @type {any} */ (step).progress + rest / STEP_TIME;
  return { x: x + (target.x - x) * Math.min(1, part), y: y + (target.y - y) * Math.min(1, part) };
}

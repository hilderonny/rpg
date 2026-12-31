// How characters and objects move: field by field (decision 0013), in fixed time steps. What stops them is passed in.
/** @typedef {import('./game.js').Direction} Direction */
/** @typedef {import('./paint.js').Point} Point */
/**
 * A movement that nobody steers, over one or more cells. progress: 0 to 1 within a cell. stepTime: seconds per cell.
 * from: the cell where it began. way: as wanted by the block. A jump is one long step: progress and stepTime count for all of its cells.
 * @typedef {{ direction: Direction, way: import('./game.js').Way, manner: import('./game.js').Manner, cellsLeft: number, progress: number, stepTime: number, from: Point }} Motion
 */
/** x and y stay the cell that is being left until the next one is reached. @typedef {{ x: number, y: number, motion: Motion|null }} Body */
/**
 * step: the cell to which the player walks, progress 0 to 1, stepTime: seconds. walked: milliseconds spent moving so far; it survives a stop, so that
 * single steps alternate the feet.
 * @typedef {Body & { facing: Direction, step: { x: number, y: number, progress: number, stepTime: number }|null, walked: number }} Mover
 */
/** @typedef {(cell: Point) => boolean} IsFree */

/** Seconds per cell for whoever hurries by itself. */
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
export const nextCell = (cell, direction) => cellAhead(cell, direction, 1);
/** @param {Point} cell @param {Direction} direction @param {number} count of cells @returns {Point} */
const cellAhead = ({ x, y }, direction, count) => ({ x: x + WAYS[direction].x * count, y: y + WAYS[direction].y * count });
/** The first cell that a movement has to find free: a jump goes over all but the last one. @param {Point} cell @param {Direction} direction @param {{ count: number, manner?: import('./game.js').Manner }} move @returns {Point} */
export const firstGoal = (cell, direction, { count, manner }) => cellAhead(cell, direction, manner === 'jump' ? count : 1);
/** The cell to which a moving body goes right now. @param {Point & { motion: Motion }} body @returns {Point} */
export const headingOf = (body) => firstGoal(body, body.motion.direction, { count: body.motion.cellsLeft, manner: body.motion.manner });

/** @param {Point} cell @returns {Mover} */
export const standAt = ({ x, y }) => ({ x, y, facing: 'down', step: null, motion: null, walked: 0 });

/** @param {Mover} mover */
export const isStanding = ({ step, motion }) => step === null && motion === null;

/**
 * Starts a step, or only turns if the way is closed.
 * @param {Mover} mover
 * @param {Direction} wanted
 * @param {IsFree} isFree
 * @param {number} duration milliseconds; it lasts whole ticks, so that all of them are equally long
 * @returns {Mover}
 */
export function startStep(mover, wanted, isFree, duration) {
  const target = nextCell(mover, wanted);
  return { ...mover, facing: wanted, step: isFree(target) ? { ...target, progress: 0, stepTime: ticksOf(duration) * TICK } : null };
}

/** One tick of a step. @param {Mover} mover @returns {Mover} */
export function tickStep(mover) {
  if (!mover.step) return mover;
  const { x, y, stepTime } = mover.step;
  const progress = mover.step.progress + TICK / stepTime;
  const walked = afterTick(mover.walked);
  return progress < 1 - PRECISION ? { ...mover, step: { x, y, progress, stepTime }, walked } : { ...mover, x, y, step: null, walked };
}

/**
 * Starts a movement; without a way nothing happens.
 * @template {Body} T
 * @param {T} body
 * @param {{ direction: Direction, way?: import('./game.js').Way, manner?: import('./game.js').Manner, count: number, duration: number }} move cells, milliseconds in total
 * @param {IsFree} isFree
 * @returns {T}
 */
export const startMotion = (body, { direction, way = direction, manner = 'walk', count, duration }, isFree) =>
  isFree(firstGoal(body, direction, { count, manner }))
    ? { ...body, motion: { direction, way, manner, cellsLeft: count, progress: 0, stepTime: duration / 1000 / (manner === 'jump' ? 1 : count), from: { x: body.x, y: body.y } } }
    : body;

/** One tick of a movement; it can lead through several cells. An obstacle ends it, but no jump. @template {Body} T @param {T} body @param {IsFree} isFree @returns {T} */
export function tickMotion(body, isFree) {
  if (!body.motion) return body;
  let { x, y } = body;
  let { cellsLeft, progress } = body.motion;
  const { direction, stepTime } = body.motion;
  progress += TICK / stepTime;
  if (body.motion.manner === 'jump') {
    return progress > 1 - PRECISION ? { ...body, ...headingOf(/** @type {any} */ (body)), motion: null } : { ...body, motion: { ...body.motion, progress } };
  }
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
  if (body.motion) return [body, headingOf(/** @type {any} */ (body))];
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
  const { x, y } = body;
  const target = goalOf(body);
  const part = partOf(body, rest);
  return { x: x + (target.x - x) * part, y: y + (target.y - y) * part };
}

/** How much of the way to its next cell, or of its jump, is done, 0 to 1. @param {Body & { step?: Mover['step'] }} body @param {number} rest see placeOf */
function partOf({ motion, step }, rest) {
  const going = motion ?? step;
  return going ? Math.min(1, going.progress + rest / going.stepTime) : 0;
}

/** How high a jump is in the middle, in cells. */
const JUMP_HEIGHT = 0.9;
/** How high a body is in the air, in cells; null if it does not jump. @param {Body} body @param {number} rest see placeOf */
export const liftOf = (body, rest) => (body.motion?.manner === 'jump' ? JUMP_HEIGHT * Math.sin(Math.PI * partOf(body, rest)) : null);

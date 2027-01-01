// The running game: player, objects, characters and their logic. Everything is plain data. Mechanisms: docs/architecture/objects.md
// and docs/architecture/characters-in-worlds.md
import { movesStanding, walkedAtFirst } from './actor.js';
import { DEFAULT_STEP_TIME, DIRECTIONS, isActor } from './game.js';
import { beginItems, isGranted, limitItems } from './item.js';
import { MIN_MOVE_TIME, allBlocks, blocksIn, cellOfGoal, createRule, isSpeech, itemOf, limitNumber, shownAnswers, templateOf, typeFor } from './logic.js';
import {
  PRECISION, STEP_TIME, TICK, cellsOf, firstGoal, goalOf, isStanding, nextCell, standAt, startMotion, startStep, tickMotion, tickStep, ticksOf, waysTo,
  withWalkingTick,
} from './movement.js';
import { contains } from './paint.js';
import { nextRandom } from './random.js';
import { fixedProperties, valueOf } from './template.js';
import { showsSameTile } from './thing.js';

/** @typedef {import('./game.js').Block} Block */
/** @typedef {import('./game.js').Cell} Cell */
/** @typedef {import('./game.js').Direction} Direction */
/** @typedef {import('./game.js').Game} Game */
/** @typedef {import('./game.js').Placed} Placed */
/** @typedef {import('./game.js').Rule} Rule */
/** @typedef {import('./game.js').Template} Template */
/** @typedef {import('./game.js').Value} Value */
/** @typedef {import('./game.js').Way} Way */
/** @typedef {import('./game.js').World} World */
/** @typedef {import('./movement.js').Motion} Motion */
/** @typedef {import('./movement.js').Mover} Mover */
/** @typedef {import('./paint.js').Point} Point */
/**
 * An object or a character. values: all own properties. Only characters have facing, look (its id) and walked (as in Mover); they have no picture,
 * and isWalkable means that they are invisible.
 * @typedef {{ x: number, y: number, picture: Cell|null, isWalkable: boolean, values: Record<string, Value>, motion: Motion|null, facing?: Direction, look?: string, walked?: number }} ThingState
 */
/**
 * A rule at work. rest: blocks still to do; an open text or question is the first of them. waitsFor: a text to be closed, the movement that it started, or time; mover: who moves
 * then, 'player' or the id of a placed object; ticks: how long it still waits, else 0. repeats: its trigger is "repeat". follows: it has opened a world and goes on where the player is; its blocks still mean the
 * objects of its own world.
 * @typedef {{ worldId: string, placedId: string, ruleId: string, follows: boolean, repeats: boolean, waitsFor: 'text'|'motion'|'time'|null, mover: string|null, ticks: number, rest: Block[] }} Run
 */
/** The player on the way to a cell of a world. ticks: how many have passed. @typedef {{ worldId: string, x: number, y: number, facing: Direction, ticks: number }} Passage */
/**
 * worlds: objects by world and placed id. passage: meanwhile everything else stands still. rest: seconds that do not fill a tick yet.
 * look: id of the look of the player, null without a character. values: own properties of the player character, known in every world; playerValue tells what counts. items: numbers in the bag by id, all of the game. text: of the open text or question, see speechOf.
 * sounds: ids of those that began during the last call, to be played once. song: id or NO_SONG, set by a block in this world; null: that of the world, see songOf in sound.js.
 * hailed: id of a character in the world of the player that has been spoken to while walking and answers when it stands. pushed: ticks that the player has been
 * pushing against a character. bumped: objects that it has bumped into since it holds this direction; they start only once per push. seed: see random.js.
 * @typedef {{ worldId: string, mover: Mover, look: string|null, worlds: Record<string, Record<string, ThingState>>, runs: Run[], values: Record<string, boolean|number>, items: Record<string, number>, text: string|null, sounds: string[], song: string|null, passage: Passage|null, hailed: string|null, pushed: number, bumped: { direction: Direction, ids: string[] }|null, seed: number, rest: number }} Play
 */
/** @typedef {'done'|'busy'|'left'} Outcome  busy: the block has to be tried again later; left: not before the player is back in the world of the run */

/** Blocks per tick, so that endless chains never freeze the app. */
export const MAX_BLOCKS_PER_TICK = 1000;
/** Length of a passage; at half of it the picture is dark and the player changes the place. */
export const PASSAGE_TICKS = 24;
/** So long the player pushes until a follower gives way, and so long it then stays away, in ticks. */
const PUSH_TICKS = 18;
const AWAY_TIME = 500;

// Finding things quickly: lists of a game are never modified

/** @type {WeakMap<object[], Map<string, any>>} */
const indexes = new WeakMap();
/** @template {{ id: string }} T @param {T[]} list @param {string} id @returns {T|undefined} */
function find(list, id) {
  let index = indexes.get(list);
  if (!index) indexes.set(list, (index = new Map(list.map((entry) => [entry.id, entry]))));
  return index.get(id);
}

/** @typedef {import('./template.js').Templates} Templates */
/** @param {Templates} game @param {string} id */
const templateIn = (game, id) => find(game.things, id) ?? find(game.actors, id);
/** Template of what is placed. @param {Templates} game @param {Pick<World, 'placed'>} world @param {string} placedId */
export const templateOfPlaced = (game, world, placedId) => templateIn(game, find(world.placed, placedId)?.thingId ?? '');

/** @param {Templates} game @returns {import('./game.js').Actor|undefined} */
const playerIn = ({ actors, playerId }) => (playerId ? find(actors, playerId) : undefined);
/** The player as it begins. facing: like its character by default. @param {Templates} game @param {Point & { facing?: Direction }} cell @returns {Mover} */
const playerAt = (game, cell) => ({ ...standAt(cell), facing: cell.facing ?? playerIn(game)?.facing ?? 'down' });
/** @param {Templates} game */
export const beginLook = (game) => playerIn(game)?.looks[0].id ?? null;
/** What the player character begins with. @param {Templates} game @returns {Play['values']} */
export const beginValues = (game) => Object.fromEntries((playerIn(game)?.properties ?? []).map(({ id, initial }) => [id, initial]));

/**
 * What "Falls" reads: an own property, which is "yes" as long as something in the bag grants it, or the number of an item.
 * @param {Pick<Game, 'items'>} game
 * @param {Pick<Play, 'values'|'items'>} play
 * @param {string} property
 */
export function playerValue(game, { values, items }, property) {
  const itemId = itemOf(property);
  if (itemId !== null) return items[itemId] ?? 0;
  return values[property] === false && isGranted(game, items, property) ? true : values[property];
}

/** @param {Template} template @param {Placed} placed @returns {ThingState} */
function stateOf(template, placed) {
  const { x, y } = placed;
  const values = Object.fromEntries(template.properties.map((property) => [property.id, valueOf(placed, property)]));
  if (!isActor(template)) return { x, y, picture: template.picture, isWalkable: template.isWalkable, values, motion: null };
  const [facing, look, isVisible] = fixedProperties(template).map((property) => valueOf(placed, property));
  return { x, y, picture: null, isWalkable: !isVisible, values, motion: null, facing, look, walked: movesStanding(template, look) ? walkedAtFirst(template, look, facing) : 0 };
}

/** A character, not an object. @param {ThingState} state @returns {state is ThingState & { facing: Direction, walked: number }} */
export const isFigure = (state) => state.facing !== undefined;

/** @type {WeakMap<Pick<Game, 'worlds'>, Map<string, string[]>>} */
const repeating = new WeakMap();
/** Ids of what has a "repeat" rule in a world. @param {Templates & Pick<Game, 'worlds'>} game @param {World} world */
function idsOfRepeating(game, world) {
  let byWorld = repeating.get(game);
  if (!byWorld) repeating.set(game, (byWorld = new Map()));
  let ids = byWorld.get(world.id);
  if (!ids) {
    const has = (/** @type {Placed} */ { rules, thingId }) => (rules ?? templateIn(game, thingId)?.rules ?? []).some(isRepeat);
    byWorld.set(world.id, (ids = world.placed.filter(has).map(({ id }) => id)));
  }
  return ids;
}
/** @param {Rule} rule */
const isRepeat = ({ trigger }) => trigger.kind === 'repeat';

/** The run belongs to the world of the player or has come along; all others stand still. @param {Pick<Play, 'worldId'>} play @param {Run} run */
export const isHere = ({ worldId }, run) => run.follows || run.worldId === worldId;

/**
 * The game while time passes. It changes its own copies; the states inside are replaced, never modified. `world` is that of the
 * player; what a block means is looked up in the world of its run.
 */
class Stage {
  /** @param {Templates & Pick<Game, 'worlds'>} game @param {Play} play @param {boolean} [isBeginning] only blocks for the beginning count */
  constructor(game, play, isBeginning = false) {
    this.game = game;
    this.isBeginning = isBeginning;
    /** Blocks that may still run in this tick. */
    this.budget = 0;
    this.play = { ...play, sounds: [], runs: [...play.runs], worlds: { ...play.worlds } };
    /** Worlds whose objects are copies already. @type {Set<string>} */
    this.copied = new Set();
    /** Looks before they were changed, with a function that starts the new one. @type {Map<string, { old: any, now: () => any, restart: () => void }>} */
    this.changedLooks = new Map();
  }

  get world() {
    return this.worldOf(this.play.worldId);
  }

  /** @param {string} worldId */
  worldOf(worldId) {
    return /** @type {World} */ (find(this.game.worlds, worldId));
  }

  /** @param {string} worldId @param {string} id @param {ThingState} state */
  putThing(worldId, id, state) {
    const { worlds } = this.play;
    if (!this.copied.has(worldId)) worlds[worldId] = { ...worlds[worldId] };
    this.copied.add(worldId);
    worlds[worldId][id] = state;
  }

  // Looks

  /**
   * A new look begins with its first tile. Only what differs at the end of a tick counts: between two cells of water the player has another
   * look for a moment. @param {string|null} placedId null: the player @param {string} worldId @param {string} look
   */
  setLook(placedId, worldId, look) {
    const key = placedId === null ? '' : `${worldId}/${placedId}`;
    const stateNow = () => this.play.worlds[worldId][/** @type {string} */ (placedId)];
    const now = () => (placedId === null ? this.play.look : stateNow().look);
    if (!this.changedLooks.has(key)) {
      const restart = () => {
        const actor = placedId === null ? playerIn(this.game) : templateOfPlaced(this.game, this.worldOf(worldId), placedId);
        const { facing } = placedId === null ? this.play.mover : stateNow();
        const walked = walkedAtFirst(/** @type {any} */ (actor), now(), /** @type {Direction} */ (facing));
        if (placedId === null) this.play.mover = { ...this.play.mover, walked };
        else this.putThing(worldId, placedId, { ...stateNow(), walked });
      };
      this.changedLooks.set(key, { old: now(), now, restart });
    }
    if (placedId === null) this.play.look = look;
    else this.putThing(worldId, placedId, { ...stateNow(), look });
  }

  restartLooks() {
    for (const { old, now, restart } of this.changedLooks.values()) if (now() !== old) restart();
    this.changedLooks.clear();
  }

  /** Who stands with a look that is animated all the time. */
  tickStanding() {
    const { mover, look, worldId, worlds } = this.play;
    if (isStanding(mover) && movesStanding(playerIn(this.game), look)) this.play.mover = withWalkingTick(mover);
    for (const [id, state] of Object.entries(worlds[worldId])) {
      if (!isFigure(state) || state.motion) continue;
      if (movesStanding(/** @type {any} */ (templateOfPlaced(this.game, this.world, id)), state.look)) this.putThing(worldId, id, withWalkingTick(state));
    }
  }

  // Cells

  /** @param {Point} cell @param {string} [ownId] who wants to go there, else the player @returns {boolean} */
  isFree(cell, ownId) {
    return this.lookAt(cell, ownId) === 'free';
  }

  /** someone: only the player or characters are in the way. @param {Point} cell @param {string} [ownId] as isFree @param {string} [passedId] an object that does not count @returns {'free'|'someone'|'closed'} */
  lookAt(cell, ownId, passedId) {
    const { world } = this;
    if (!contains(world, cell) || world.blocked[cell.y * world.width + cell.x]) return 'closed';
    const things = this.play.worlds[world.id];
    const isThere = (/** @type {Point} */ { x, y }) => x === cell.x && y === cell.y;
    let isSomeone = ownId !== undefined && cellsOf(this.play.mover).some(isThere);
    for (const id in things) {
      const thing = things[id];
      if (thing.isWalkable || id === ownId || id === passedId || !cellsOf(thing).some(isThere)) continue;
      if (!isFigure(thing)) return 'closed';
      isSomeone = true;
    }
    return isSomeone ? 'someone' : 'free';
  }

  /** @param {Point} cell */
  idsAt({ x, y }) {
    const things = this.play.worlds[this.play.worldId];
    return Object.keys(things).filter((id) => cellsOf(things[id]).some((cell) => cell.x === x && cell.y === y));
  }

  // Rules

  /** @param {string} worldId @param {string} placedId @returns {Rule[]} */
  rulesOf(worldId, placedId) {
    const world = this.worldOf(worldId);
    return find(world.placed, placedId)?.rules ?? templateOfPlaced(this.game, world, placedId)?.rules ?? [];
  }

  /**
   * Starts the matching rules of an object that are not running yet.
   * @param {Pick<Run, 'worldId'|'placedId'|'follows'>} owner follows: started by a rule that does
   * @param {(trigger: import('./game.js').Trigger) => boolean} matches
   * @param {number} [index] in the list of runs, the end by default
   */
  fire({ worldId, placedId, follows }, matches, index = this.play.runs.length) {
    const { runs } = this.play;
    const rules = this.rulesOf(worldId, placedId).filter(
      (rule) =>
        rule.blocks.length > 0 && matches(rule.trigger) &&
        !runs.some((run) => run.ruleId === rule.id && run.placedId === placedId && run.worldId === worldId),
    );
    runs.splice(index, 0, ...rules.map((rule) => ({
      worldId, placedId, ruleId: rule.id, follows, repeats: isRepeat(rule), waitsFor: null, mover: null, ticks: 0, rest: rule.blocks,
    })));
  }

  /**
   * Whether a rule that does not repeat belongs to it, or still moves or turns it. Meanwhile its repeating rules rest.
   * @param {string} worldId
   * @param {string} id
   */
  isBusy(worldId, id) {
    const isMeant = (/** @type {Run} */ run, /** @type {Block} */ block) =>
      (block.kind === 'move' || (block.kind === 'set' && block.property === 'facing')) && this.idsOf(block.target, run).includes(id);
    return this.play.runs.some(
      (run) =>
        !run.repeats && run.worldId === worldId && isHere(this.play, run) &&
        (run.placedId === id || run.mover === id || blocksOf(run).some((block) => isMeant(run, block))),
    );
  }

  /** @param {Run} run */
  isResting(run) {
    return run.repeats && this.isBusy(run.worldId, run.placedId);
  }

  /** Works off blocks until all runs wait or the budget is spent. */
  work() {
    this.budget = MAX_BLOCKS_PER_TICK;
    const { runs } = this.play;
    /** Runs whose next block cannot start yet. */
    const busy = new Set();
    while (this.play.text === null && this.play.passage === null) {
      const at = runs.findIndex((run) => isHere(this.play, run) && run.waitsFor === null && !busy.has(keyOf(run)) && !this.isResting(run));
      if (at < 0) return;
      const run = runs[at];
      if (this.budget-- <= 0) {
        // Others come first in the next tick, so that an endless chain does not hold them up
        runs.push(...runs.splice(at, 1));
        return;
      }
      const [block, ...rest] = run.rest;
      const next = { ...run, rest };
      runs[at] = next;
      const work = WORK[block.kind];
      if (!this.isBeginning || work.atBeginning) {
        const outcome = work.run(this, block, next, at);
        if (outcome !== 'done') {
          runs[at] = outcome === 'left' ? { ...run, follows: false } : run;
          busy.add(keyOf(run));
          continue;
        }
      }
      this.finish(next);
    }
  }

  /** Removes a run that has nothing left to do or to wait for. @param {Run} run */
  finish(run) {
    if (run.rest.length || run.waitsFor) return;
    const { runs } = this.play;
    runs.splice(runs.indexOf(run), 1);
  }

  /** What a run waited for is over. @param {(run: Run) => boolean} matches */
  resume(matches) {
    const { runs } = this.play;
    for (const run of runs.filter((entry) => isHere(this.play, entry) && matches(entry))) {
      const next = { ...run, waitsFor: null, mover: null, ticks: 0 };
      runs[runs.indexOf(run)] = next;
      this.finish(next);
    }
  }

  /** The object that a block means. @param {string|null} target @param {Run} run @returns {string|null} */
  idOf(target, run) {
    const id = target === 'self' ? run.placedId : target;
    return id !== null && Object.hasOwn(this.play.worlds[run.worldId], id) ? id : null;
  }

  /** All objects that a block means. @param {string|null} target @param {Run} run @returns {string[]} */
  idsOf(target, run) {
    const thingId = templateOf(target);
    if (thingId !== null) return this.worldOf(run.worldId).placed.filter((placed) => placed.thingId === thingId).map(({ id }) => id);
    const id = this.idOf(target, run);
    return id === null ? [] : [id];
  }

  /** A block without target, property or look is skipped. @param {{ target: string|null, property: string|null, value: any }} block @param {Run} run */
  propertyOf({ target, property, value: wanted }, run) {
    if (property === 'look' && wanted === null) return null;
    if (target === 'player') {
      const type = typeFor(target, playerIn(this.game), property);
      if (property === null || type === null) return null;
      return { id: target, property, type, value: property === 'facing' ? this.play.mover.facing : property === 'look' ? this.play.look : playerValue(this.game, this.play, property) };
    }
    const id = this.idOf(target, run);
    const type = id === null ? null : typeFor(target, templateOfPlaced(this.game, this.worldOf(run.worldId), id), property);
    if (id === null || property === null || type === null) return null;
    const { picture, isWalkable, facing, look, values } = this.play.worlds[run.worldId][id];
    const fixed = { picture, walkable: isWalkable, facing, look, visible: !isWalkable };
    return { id, property, type, value: Object.hasOwn(fixed, property) ? /** @type {any} */ (fixed)[property] : values[property] };
  }

  // Directions

  /**
   * Which way a movement goes: settled once, when its block starts.
   * @param {import('./game.js').MoveBlock} block
   * @param {string} [ownId] who moves, else the player
   * @returns {{ direction: Direction|null, isClosed: boolean }} direction: null = stays as it is; isClosed: it only turns
   */
  settleWay(block, ownId) {
    const { mover, worldId, worlds } = this.play;
    const body = ownId === undefined ? mover : worlds[worldId][ownId];
    const way = block.direction;
    const isFree = (/** @type {Direction} */ direction) => this.isFree(firstGoal(body, direction, block), ownId);
    if (way === 'random') {
      const free = DIRECTIONS.filter(isFree);
      if (!free.length) return { direction: null, isClosed: true };
      const { seed, value } = nextRandom(this.play.seed);
      this.play.seed = seed;
      return { direction: free[Math.floor(value * free.length)], isClosed: false };
    }
    if (way === 'ahead') return { direction: body.facing ?? mover.facing, isClosed: false }; // objects have no direction of their own
    if (way !== 'toPlayer') return { direction: way, isClosed: false };
    const ways = waysTo(body, goalOf(mover));
    const open = ways.find((direction) => isFree(direction) && this.leavesWayOut(firstGoal(body, direction, block)));
    return { direction: open ?? ways[0] ?? null, isClosed: open === undefined };
  }

  /** Whoever goes to the player never takes the last free cell beside it: followers must not lock it in. @param {Point} taken */
  leavesWayOut(taken) {
    const goal = goalOf(this.play.mover);
    const around = DIRECTIONS.map((direction) => nextCell(goal, direction));
    const isTaken = ({ x, y }) => x === taken.x && y === taken.y;
    return !around.some(isTaken) || around.some((cell) => !isTaken(cell) && this.isFree(cell));
  }

  /** A character looks to the player. @param {string} worldId @param {string} id */
  turnToPlayer(worldId, id) {
    const state = this.play.worlds[worldId][id];
    const [facing] = waysTo(state, goalOf(this.play.mover));
    if (facing && isFigure(state)) this.putThing(worldId, id, { ...state, facing });
  }

  // Time

  /** The player has reached a cell. @param {Point} from where it stood before */
  arrive(from) {
    const { mover, worldId, worlds } = this.play;
    if (mover.x === from.x && mover.y === from.y) return;
    this.play.bumped = null;
    const standingAt = (/** @type {Point} */ cell) =>
      Object.entries(worlds[worldId])
        .filter(([, { x, y }]) => x === cell.x && y === cell.y)
        .map(([placedId]) => ({ worldId, placedId, follows: false }));
    for (const owner of standingAt(from)) this.fire(owner, ({ kind }) => kind === 'leave');
    for (const owner of standingAt(mover)) this.fire(owner, ({ kind }) => kind === 'enter');
  }

  tickPlayer() {
    const { mover } = this.play;
    if (mover.step) {
      this.play.mover = tickStep(mover);
      if (!this.play.mover.step) this.arrive(mover);
    } else if (mover.motion) {
      this.play.mover = withWalkingTick(tickMotion(mover, (cell) => this.isFree(cell)));
      if (this.play.mover.motion) return;
      this.resume((run) => run.waitsFor === 'motion' && run.mover === 'player');
      this.arrive(mover.motion.from);
    }
  }

  /** Every movement has exactly one run that waits for it. Objects only move in the world of the player. */
  tickThings() {
    const { worldId, worlds } = this.play;
    const waits = (/** @type {Run} */ run) => run.worldId === worldId && run.waitsFor === 'motion' && run.mover !== 'player';
    const moving = this.play.runs.filter(waits);
    for (const { mover } of moving) {
      const id = /** @type {string} */ (mover);
      const before = worlds[worldId][id];
      const isHailed = this.play.hailed === id;
      const { way = null, stepTime = 0 } = before.motion ?? {};
      const mayGo = (/** @type {Point} */ cell) => !isHailed && this.isFree(cell, id) && (way !== 'toPlayer' || this.leavesWayOut(cell));
      // The player waits for whoever has been spoken to, so it hurries
      const body = isHailed && before.motion ? { ...before, motion: { ...before.motion, stepTime: Math.min(stepTime, STEP_TIME) } } : before;
      const after = tickMotion(body, mayGo);
      if (after.motion) after.motion = { ...after.motion, stepTime };
      this.putThing(worldId, id, isFigure(after) ? withWalkingTick(after) : after);
      if (after.motion) continue;
      this.keepRest(id, before, after, isHailed);
      this.resume((run) => waits(run) && run.mover === id);
    }
  }

  /**
   * A character that stops for the player or for another character walks the rest of its way later.
   * @param {string} id
   * @param {ThingState} before
   * @param {ThingState} after
   * @param {boolean} isHailed
   */
  keepRest(id, before, after, isHailed) {
    const { runs, worldId } = this.play;
    const { motion } = before;
    if (!motion || !isFigure(after)) return;
    const { direction, way, cellsLeft, stepTime } = motion;
    const count = cellsLeft - Math.abs(after.x - before.x) - Math.abs(after.y - before.y);
    if (count <= 0) return;
    const isSettled = isFixed(way) || way === 'ahead';
    if (!isHailed && (!isSettled || this.lookAt(nextCell(after, direction), id) !== 'someone')) return;
    const at = runs.findIndex((run) => run.worldId === worldId && run.waitsFor === 'motion' && run.mover === id);
    const duration = Math.max(MIN_MOVE_TIME, Math.round(count * stepTime * 1000));
    runs[at] = { ...runs[at], rest: [{ id: 'rest', kind: 'move', target: id, direction: isSettled ? direction : way, count, duration, manner: 'walk' }, ...runs[at].rest] };
  }

  /** Waiting ends; a rule that rests does not wait either. */
  tickWaits() {
    const { runs } = this.play;
    const isOver = (/** @type {Run} */ run) => run.waitsFor === 'time' && run.ticks === 0;
    for (const [at, run] of runs.entries()) {
      if (run.waitsFor === 'time' && isHere(this.play, run) && !this.isResting(run)) runs[at] = { ...run, ticks: run.ticks - 1 };
    }
    if (runs.some(isOver)) this.resume(isOver);
  }

  /** Who has been spoken to while walking answers as soon as it stands. */
  answerHail() {
    const { hailed, worldId, worlds } = this.play;
    if (hailed === null) return;
    const { motion, isWalkable } = worlds[worldId][hailed];
    if (motion) return;
    this.play.hailed = null;
    if (!isWalkable) this.beSpokenTo(hailed);
  }

  /** Its rules start; a character turns to the player first. @param {string} id in the world of the player */
  beSpokenTo(id) {
    const { runs, worldId } = this.play;
    const before = runs.length;
    this.fire({ worldId, placedId: id, follows: false }, isTalk);
    if (runs.length > before) this.turnToPlayer(worldId, id);
  }

  startRepeating() {
    const { worldId } = this.play;
    for (const placedId of idsOfRepeating(this.game, this.world)) {
      if (!this.isBusy(worldId, placedId)) this.fire({ worldId, placedId, follows: false }, ({ kind }) => kind === 'repeat');
    }
  }

  /**
   * If several rules want to open a world at the same moment, the first counts. The others would wait here and carry the player off
   * at the next visit.
   * @param {Run} first
   */
  dropRivals(first) {
    const { runs, worldId } = this.play;
    const isRival = (/** @type {Run} */ run) =>
      run !== first && !run.follows && run.worldId === worldId && run.waitsFor === null &&
      blocksOf(run).some(({ kind }) => kind === 'goto');
    runs.splice(0, runs.length, ...runs.filter((run) => !isRival(run)));
  }

  /** Neither "leave" nor "enter": else two portals would throw the player back and forth. */
  arriveInWorld() {
    const { worldId, x, y, facing } = /** @type {Passage} */ (this.play.passage);
    if (worldId !== this.play.worldId) this.play.song = null;
    this.play.worldId = worldId;
    this.play.hailed = null;
    this.play.bumped = null;
    this.play.mover = { ...this.play.mover, x, y, facing };
  }

  tickPassage() {
    const passage = /** @type {Passage} */ (this.play.passage);
    const ticks = passage.ticks + 1;
    if (ticks === PASSAGE_TICKS / 2) this.arriveInWorld();
    this.play.passage = ticks < PASSAGE_TICKS ? { ...passage, ticks } : null;
  }

  /** @param {Direction|null} wanted */
  walk(wanted) {
    const { text, passage, hailed, mover } = this.play;
    if (wanted !== this.play.bumped?.direction) this.play.bumped = null;
    if (!wanted || text !== null || passage !== null || hailed !== null || !isStanding(mover)) return;
    this.play.mover = startStep(mover, wanted, (cell) => this.isFree(cell), this.stepTime);
    if (!this.play.mover.step) this.bump(wanted);
  }

  /** Of the player, in milliseconds. */
  get stepTime() {
    return playerIn(this.game)?.looks.find(({ id }) => id === this.play.look)?.stepTime ?? DEFAULT_STEP_TIME;
  }

  /** The way is closed. Rules of the objects there start and work at once, so that swimming from cell to cell never stops. @param {Direction} direction */
  bump(direction) {
    const { world } = this;
    const { mover, worldId, worlds, runs, bumped } = this.play;
    const cell = nextCell(mover, direction);
    if (!contains(world, cell) || world.blocked[cell.y * world.width + cell.x]) return;
    const known = bumped?.ids ?? [];
    const before = runs.length;
    const ids = this.idsAt(cell).filter((id) => {
      const state = worlds[worldId][id];
      if (isFigure(state) || state.isWalkable || state.motion || known.includes(id)) return false;
      const count = runs.length;
      this.fire({ worldId, placedId: id, follows: false }, isBump);
      return runs.length > count;
    });
    if (runs.length === before) return;
    this.play.bumped = { direction, ids: [...known, ...ids] };
    this.work();
  }

  /** The player steps onto the object into which it has bumped. Nothing else may be in the way. @param {Run} run */
  admit({ worldId, placedId, ruleId }) {
    const { mover, worlds } = this.play;
    if (worldId !== this.play.worldId || !isStanding(mover)) return;
    const rule = this.rulesOf(worldId, placedId).find(({ id }) => id === ruleId);
    const state = worlds[worldId][placedId];
    const cell = nextCell(mover, mover.facing);
    if (!rule || !isBump(rule.trigger) || state.motion || state.x !== cell.x || state.y !== cell.y) return;
    this.play.mover = startStep(mover, mover.facing, () => this.lookAt(cell, undefined, placedId) === 'free', this.stepTime);
  }

  /** Against a wall or a character. After a while a follower that is in the way steps aside. @param {Direction|null} wanted */
  push(wanted) {
    const { text, passage, hailed, mover, worldId, worlds } = this.play;
    const cell = wanted && text === null && passage === null && hailed === null && isStanding(mover) ? nextCell(mover, wanted) : null;
    this.play.pushed = cell && wanted === mover.facing ? this.play.pushed + 1 : 0;
    if (!cell || !wanted || this.play.pushed < PUSH_TICKS) return;
    this.play.pushed = 0;
    for (const id of this.idsAt(cell)) {
      const state = worlds[worldId][id];
      if (!isFigure(state) || state.isWalkable || state.motion || !this.isFollower(id) || this.isBusy(worldId, id)) continue;
      const direction = [wanted, ...DIRECTIONS].find((way) => this.isFree(nextCell(state, way), id));
      if (!direction) continue;
      this.putThing(worldId, id, startMotion({ ...state, facing: direction }, { direction, count: 1, duration: STEP_TIME * 1000 }, () => true));
      this.play.runs.push({
        worldId, placedId: id, ruleId: 'give-way', follows: false, repeats: false, waitsFor: 'motion', mover: id, ticks: 0,
        rest: [{ id: 'away', kind: 'wait', duration: AWAY_TIME }],
      });
    }
  }

  /** Some rule of it leads it to the player. @param {string} id in the world of the player */
  isFollower(id) {
    return [...allBlocks(this.rulesOf(this.play.worldId, id))].some(({ block }) => block.kind === 'move' && block.target === 'self' && block.direction === 'toPlayer');
  }

  /** @param {Direction|null} wanted */
  tick(wanted) {
    if (this.play.passage) {
      this.tickPassage();
      if (this.play.passage) return;
    }
    this.tickStanding();
    this.tickPlayer();
    this.tickThings();
    this.tickWaits();
    this.answerHail();
    this.startRepeating();
    this.work();
    this.walk(wanted);
    this.push(wanted);
    this.restartLooks();
  }
}

/** All that a run still has to do, also inside of blocks. @param {Run} run */
const blocksOf = ({ rest }) => (rest.length ? [...allBlocks([{ ...createRule(''), blocks: rest }])].map(({ block }) => block) : []);
/** One of the four, neither random nor to the player. @param {Way} way */
const isFixed = (way) => DIRECTIONS.includes(/** @type {Direction} */ (way));
/** @param {import('./game.js').Trigger} trigger */
const isTalk = ({ kind }) => kind === 'talk';
/** @param {import('./game.js').Trigger} trigger */
const isBump = ({ kind }) => kind === 'bump';

/** @param {Run} run */
const keyOf = ({ worldId, placedId, ruleId }) => `${worldId}/${placedId}/${ruleId}`;

/**
 * What each kind of block does. atBeginning: it also counts before the first picture. The run already lacks the block.
 * @type {Record<Block['kind'], { atBeginning?: boolean, run: (stage: Stage, block: any, run: Run, at: number) => Outcome }>}
 */
const WORK = {
  if: {
    atBeginning: true,
    run(stage, block, run) {
      const found = stage.propertyOf(block, run);
      if (found) run.rest = [...blocksIn(block, compares(found.value, block) ? 'then' : 'else'), ...run.rest];
      return 'done';
    },
  },
  set: {
    atBeginning: true,
    run(stage, block, run, at) {
      if (block.target === 'player') return setPlayerProperty(stage, block, run);
      const ids = stage.idsOf(block.target, run);
      const { worldId, worlds } = stage.play;
      // Nobody walks backwards: it turns when it stands
      if (block.property === 'facing' && run.worldId === worldId && ids.some((id) => worlds[worldId][id].motion)) return 'busy';
      stage.budget -= Math.max(0, ids.length - 1); // each object counts as a block
      // Rules that start here come one after the other in the order of the objects
      for (const id of ids.toReversed()) setProperty(stage, { ...block, target: id }, run, at);
      return 'done';
    },
  },
  give: {
    run(stage, { mode, itemId, count }) {
      const { play } = stage;
      if (itemId === null || !Object.hasOwn(play.items, itemId)) return 'done';
      play.items = { ...play.items, [itemId]: limitItems(play.items[itemId] + (mode === 'give' ? count : -count)) };
      return 'done';
    },
  },
  say: { run: speak },
  ask: { run: speak },
  move: {
    run(stage, block, run) {
      if (block.target === 'player') {
        const { mover } = stage.play;
        if (!isStanding(mover)) return 'busy';
        const { direction, isClosed } = stage.settleWay(block);
        if (!direction) return 'done';
        stage.play.mover = startMotion({ ...mover, facing: direction }, { ...block, direction, way: block.direction }, (cell) => !isClosed && stage.isFree(cell));
        if (stage.play.mover.motion) Object.assign(run, { waitsFor: 'motion', mover: 'player' });
        return 'done';
      }
      const id = stage.idOf(block.target, run);
      if (id === null) return 'done';
      const { worldId } = run;
      if (worldId !== stage.play.worldId) return 'left';
      const state = stage.play.worlds[worldId][id];
      if (state.motion) return 'busy';
      const { direction, isClosed } = stage.settleWay(block, id);
      if (!direction) return 'done';
      const turned = isFigure(state) && state.facing !== direction ? { ...state, facing: direction } : state;
      if (turned !== state) stage.putThing(worldId, id, turned);
      const isWaiting = isFigure(state) && block.manner !== 'jump' && (isFixed(block.direction) || block.direction === 'ahead');
      if (isWaiting && stage.lookAt(nextCell(state, direction), id) === 'someone') return 'busy';
      stage.putThing(worldId, id, startMotion(turned, { ...block, direction, way: block.direction }, (cell) => !isClosed && stage.isFree(cell, id)));
      if (stage.play.worlds[worldId][id].motion) Object.assign(run, { waitsFor: 'motion', mover: id });
      return 'done';
    },
  },
  admit: {
    run(stage, block, run) {
      stage.admit(run);
      return 'done';
    },
  },
  wait: {
    run(stage, block, run) {
      Object.assign(run, { waitsFor: 'time', ticks: ticksOf(block.duration) });
      return 'done';
    },
  },
  goto: {
    run(stage, { worldId, x, y, direction }, run) {
      const world = worldId === null ? undefined : stage.worldOf(worldId);
      const cell = world && cellOfGoal(world, { x, y });
      if (!world || !cell || !contains(world, cell)) return 'done';
      if (!isStanding(stage.play.mover)) return 'busy';
      // The cell may be taken by now: arriving there beats being locked out (decision 0064)
      stage.play.passage = { worldId: world.id, ...cell, facing: direction, ticks: 0 };
      run.follows = true;
      stage.dropRivals(run);
      return 'done';
    },
  },
  sound: {
    run({ play }, { soundId }) {
      if (soundId !== null && !play.sounds.includes(soundId)) play.sounds = [...play.sounds, soundId];
      return 'done';
    },
  },
  music: {
    run({ play }, { songId }) {
      if (songId !== null) play.song = songId;
      return 'done';
    },
  },
};

/** Opens the text box. The block stays until the player has closed it or answered. @param {Stage} stage @param {any} block @param {Run} run @returns {Outcome} */
function speak(stage, block, run) {
  if (!isSpeech(block)) return 'done';
  stage.play.text = block.text;
  Object.assign(run, { waitsFor: 'text', rest: [block, ...run.rest] });
  return 'done';
}

/** No rules start with it, because the logic of the player character does not run. @param {Stage} stage @param {any} block @param {Run} run @returns {Outcome} */
function setPlayerProperty(stage, block, run) {
  const found = stage.propertyOf(block, run);
  if (!found || stage.isBeginning) return 'done';
  const { play } = stage;
  const { property } = found;
  if (property === 'facing') {
    if (!isStanding(play.mover)) return 'busy';
    if (DIRECTIONS.includes(block.value)) play.mover = { ...play.mover, facing: block.value };
    return 'done';
  }
  if (property === 'look') {
    stage.setLook(null, play.worldId, block.value);
    return 'done';
  }
  const old = play.values[property]; // not what an item grants
  const value = block.mode === 'by' ? limitNumber(/** @type {number} */ (old) + block.value) : block.value;
  if (value !== old) play.values = { ...play.values, [property]: value };
  return 'done';
}

/** For one object. @param {Stage} stage @param {any} block @param {Run} run @param {number} at place for rules that start @returns {void} */
function setProperty(stage, block, run, at) {
  const found = stage.propertyOf(block, run);
  if (!found) return;
  const { id, property, type, value: old } = found;
  const { worldId, follows } = run;
  const state = stage.play.worlds[worldId][id];
  const put = (/** @type {Partial<ThingState>} */ fields) => stage.putThing(worldId, id, { ...state, ...fields });
  if (block.value === 'toPlayer') {
    // Before the first picture nobody knows where the player will be
    if (!stage.isBeginning && worldId === stage.play.worldId) stage.turnToPlayer(worldId, id);
  } else if (type === 'picture') put({ picture: block.value });
  else if (property === 'facing') put({ facing: block.value });
  else if (property === 'look') stage.setLook(id, worldId, block.value);
  else if (property === 'visible') put({ isWalkable: !block.value });
  else if (property === 'walkable') put({ isWalkable: block.value });
  else {
    const value = block.mode === 'by' ? limitNumber(/** @type {number} */ (old) + block.value) : block.value;
    if (value === old) return;
    put({ values: { ...state.values, [property]: value } });
    // Before the blocks that follow, so that a door is open when the text about it appears
    stage.fire({ worldId, placedId: id, follows }, (trigger) => trigger.kind === 'change' && trigger.propertyId === property, at);
  }
}

/** @param {any} value @param {import('./game.js').IfBlock} block */
function compares(value, block) {
  if (block.property === 'picture') return showsSameTile(value, block.value);
  if (block.compare === 'atLeast') return value >= block.value;
  if (block.compare === 'atMost') return value <= block.value;
  return value === block.value;
}

/**
 * The objects and characters of a world as the game begins with them: rules for overridden values have taken effect.
 * @param {Templates} game
 * @param {World} world
 * @returns {Record<string, ThingState>}
 */
export function beginThings(game, world) {
  const states = Object.fromEntries(
    world.placed.map((placed) => [placed.id, stateOf(/** @type {Template} */ (templateIn(game, placed.thingId)), placed)]),
  );
  const overridden = world.placed.filter(({ values }) => Object.keys(values).length > 0);
  if (!overridden.length) return states;
  const stage = new Stage({ things: game.things, actors: game.actors, playerId: game.playerId, items: game.items, worlds: [world] }, {
    worldId: world.id, mover: playerAt(game, { x: 0, y: 0 }), look: beginLook(game), worlds: { [world.id]: states }, runs: [], values: beginValues(game), items: beginItems(game), text: null, sounds: [], song: null, passage: null,
    hailed: null, pushed: 0, bumped: null, seed: 0, rest: 0,
  }, true);
  for (const { id, values } of overridden) {
    stage.fire({ worldId: world.id, placedId: id, follows: false }, (trigger) => trigger.kind === 'change' && trigger.propertyId !== null && Object.hasOwn(values, trigger.propertyId));
    stage.work();
    stage.play.runs.length = 0; // an endless chain ends here
  }
  return stage.play.worlds[world.id];
}

/** @type {WeakMap<Game, Play['worlds']>} */
const beginnings = new WeakMap();
/** The objects of all worlds at the beginning, always the same ones for a game. @param {Game} game */
export function beginWorlds(game) {
  let worlds = beginnings.get(game);
  if (!worlds) beginnings.set(game, (worlds = Object.fromEntries(game.worlds.map((world) => [world.id, beginThings(game, world)]))));
  return worlds;
}

/** @param {Game} game @param {{ world: World, x: number, y: number, facing?: Direction }} start @param {number} [seed] see random.js @returns {Play} */
export const beginPlay = (game, start, seed = 0) => ({
  worldId: start.world.id,
  mover: playerAt(game, start),
  look: beginLook(game),
  worlds: beginWorlds(game),
  runs: [],
  values: beginValues(game),
  items: beginItems(game),
  text: null,
  sounds: [],
  song: null,
  passage: null,
  hailed: null,
  pushed: 0,
  bumped: null,
  seed,
  rest: 0,
});

/** @param {Game} game @param {Play} play @param {Point} cell in the world of the play @param {string} [ownId] the object that wants to go there, else the player */
export const isFreeCell = (game, play, cell, ownId) => new Stage(game, play).isFree(cell, ownId);

/** @param {Game} game @param {Play} play @param {Run} run */
export const isRestingRun = (game, play, run) => new Stage(game, play).isResting(run);

/** The player has reached the cell to which it walks; rules that start there have not begun to work. @param {Game} game @param {Play} play @returns {Play} */
export function finishStep(game, play) {
  const { mover } = play;
  if (!mover.step) return play;
  const stage = new Stage(game, play);
  stage.play.mover = { ...mover, x: mover.step.x, y: mover.step.y, step: null };
  stage.arrive(mover);
  return stage.play;
}

/** The player has arrived in the world that is being opened. @param {Game} game @param {Play} play @returns {Play} */
export function finishPassage(game, play) {
  if (!play.passage) return play;
  const stage = new Stage(game, play);
  stage.arriveInWorld();
  stage.play.passage = null;
  return stage.play;
}

/** How dark the picture is during a passage, 0 to 1. @param {Play} play */
export const darknessOf = ({ passage, rest }) => {
  const half = PASSAGE_TICKS / 2;
  return passage ? 1 - Math.min(1, Math.abs(passage.ticks + rest / TICK - half) / half) : 0;
};

/**
 * Lets time pass. A direction held on leads from one cell to the next without a pause.
 * A player who stands afterwards has taken notice of the wanted direction.
 * @param {Game} game
 * @param {Play} play
 * @param {Direction|null} wanted
 * @param {number} seconds
 * @returns {Play}
 */
export function advancePlay(game, play, wanted, seconds) {
  if (play.text !== null) return play;
  const stage = new Stage(game, play);
  stage.walk(wanted);
  stage.restartLooks();
  let rest = play.rest + seconds;
  while (rest > TICK - PRECISION && stage.play.text === null) {
    rest -= TICK;
    stage.tick(wanted);
  }
  stage.restartLooks();
  // A text ends the time of this frame, so that the result does not depend on its length
  return { ...stage.play, rest: stage.play.text === null ? Math.max(0, rest) : 0 };
}

/** A rule that does not repeat is moving it. @param {Play} play @param {string} id */
const isMovedByOther = ({ worldId, runs }, id) =>
  runs.some((run) => run.worldId === worldId && run.waitsFor === 'motion' && run.mover === id && !run.repeats);

/** The rule whose text or question is open. @param {Play} play @returns {Run|undefined} */
const openRun = ({ runs }) => runs.find(({ waitsFor }) => waitsFor === 'text');

/**
 * What the text box shows.
 * @param {Play} play
 * @returns {{ text: string, answers: { id: string, text: string }[] }|null} null: it is closed
 */
export function speechOf(play) {
  const run = play.text === null ? undefined : openRun(play);
  return run ? { text: /** @type {string} */ (play.text), answers: shownAnswers(run.rest[0]).map(({ id, text }) => ({ id, text })) } : null;
}

/**
 * The button A: closes the text, or speaks to the object or character in front of the standing player.
 * @param {Game} game
 * @param {Play} play
 * @param {string} [answerId] chosen for the open question; without a valid one a question stays open
 * @returns {Play}
 */
export function interact(game, play, answerId) {
  if (play.passage) return play;
  const stage = new Stage(game, play);
  if (play.text !== null) {
    const run = /** @type {Run} */ (openRun(play));
    const [block, ...rest] = run.rest;
    const answers = shownAnswers(block);
    const answer = answers.find(({ id }) => id === answerId);
    if (answers.length && !answer) return play;
    const next = { ...run, waitsFor: null, rest: answer ? [...answer.blocks, ...rest] : rest };
    const { runs } = stage.play;
    runs[runs.indexOf(run)] = next;
    stage.play.text = null;
    stage.finish(next);
  } else {
    if (!isStanding(play.mover) || play.hailed !== null) return play;
    const states = play.worlds[play.worldId];
    const answers = (/** @type {string} */ entry) =>
      stage.rulesOf(play.worldId, entry).some((rule) => isTalk(rule.trigger) && rule.blocks.length > 0) &&
      !(isFigure(states[entry]) && (states[entry].isWalkable || isMovedByOther(play, entry)));
    const asked = stage.idsAt(nextCell(play.mover, play.mover.facing)).filter(answers);
    const id = asked.find((entry) => isFigure(states[entry])) ?? asked[0]; // a character may stand on an object
    if (id === undefined) return play;
    if (isFigure(states[id]) && states[id].motion) {
      stage.play.hailed = id;
      return stage.play;
    }
    stage.beSpokenTo(id);
  }
  stage.work();
  stage.restartLooks();
  return stage.play;
}

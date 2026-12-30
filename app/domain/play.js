// The running game: player, objects and their logic. Everything is plain data. Mechanisms: docs/architecture/objects.md
import { showsSameTile, valueOf } from './thing.js';
import { limitNumber, templateOf, typeOfProperty } from './logic.js';
import {
  PRECISION, TICK, cellsOf, isStanding, nextCell, standAt, startMotion, startStep, tickMotion, tickStep, withWalkingTick,
} from './movement.js';
import { contains } from './paint.js';

/** @typedef {import('./game.js').Block} Block */
/** @typedef {import('./game.js').Cell} Cell */
/** @typedef {import('./game.js').Direction} Direction */
/** @typedef {import('./game.js').Game} Game */
/** @typedef {import('./game.js').Placed} Placed */
/** @typedef {import('./game.js').Rule} Rule */
/** @typedef {import('./game.js').Thing} Thing */
/** @typedef {import('./game.js').World} World */
/** @typedef {import('./movement.js').Motion} Motion */
/** @typedef {import('./movement.js').Mover} Mover */
/** @typedef {import('./paint.js').Point} Point */
/** values: all own properties. @typedef {{ x: number, y: number, picture: Cell|null, isWalkable: boolean, values: Record<string, boolean|number>, motion: Motion|null }} ThingState */
/**
 * A rule at work. rest: blocks still to do. waitsFor: a text to be closed, or the movement that it started; mover: who moves then,
 * 'player' or the id of a placed object.
 * @typedef {{ worldId: string, placedId: string, ruleId: string, waitsFor: 'text'|'motion'|null, mover: string|null, rest: Block[] }} Run
 */
/**
 * worlds: objects by world and placed id. rest: seconds that do not fill a tick yet.
 * @typedef {{ worldId: string, mover: Mover, worlds: Record<string, Record<string, ThingState>>, runs: Run[], text: string|null, rest: number }} Play
 */
/** @typedef {'done'|'busy'} Outcome  busy: the block has to be tried again later */

/** Blocks per tick, so that endless chains never freeze the app. */
export const MAX_BLOCKS_PER_TICK = 1000;

// Finding things quickly: lists of a game are never modified

/** @type {WeakMap<object[], Map<string, any>>} */
const indexes = new WeakMap();
/** @template {{ id: string }} T @param {T[]} list @param {string} id @returns {T|undefined} */
function find(list, id) {
  let index = indexes.get(list);
  if (!index) indexes.set(list, (index = new Map(list.map((entry) => [entry.id, entry]))));
  return index.get(id);
}

/** @param {Pick<Game, 'things'>} game @param {Pick<World, 'placed'>} world @param {string} placedId */
const thingOf = (game, world, placedId) => find(game.things, find(world.placed, placedId)?.thingId ?? '');

/** @param {Thing} thing @param {Placed} placed @returns {ThingState} */
const stateOf = (thing, placed) => ({
  x: placed.x, y: placed.y, picture: thing.picture, isWalkable: thing.isWalkable,
  values: Object.fromEntries(thing.properties.map((property) => [property.id, valueOf(placed, property)])), motion: null,
});

/**
 * One world while time passes. It changes its own copies; the states inside are replaced, never modified.
 */
class Stage {
  /** @param {Pick<Game, 'things'>} game @param {World} world @param {Play} play @param {boolean} [isBeginning] only blocks for the beginning count */
  constructor(game, world, play, isBeginning = false) {
    this.game = game;
    this.world = world;
    this.isBeginning = isBeginning;
    /** Blocks that may still run in this tick. */
    this.budget = 0;
    this.play = { ...play, runs: [...play.runs], worlds: { ...play.worlds, [world.id]: { ...play.worlds[world.id] } } };
    this.things = this.play.worlds[world.id];
  }

  // Cells

  /** @param {Point} cell @param {string} [ownId] the object that wants to go there @returns {boolean} */
  isFree(cell, ownId) {
    if (!contains(this.world, cell) || this.world.blocked[cell.y * this.world.width + cell.x]) return false;
    const isThere = (/** @type {Point} */ { x, y }) => x === cell.x && y === cell.y;
    for (const id in this.things) {
      const thing = this.things[id];
      if (!thing.isWalkable && id !== ownId && cellsOf(thing).some(isThere)) return false;
    }
    return ownId === undefined || !cellsOf(this.play.mover).some(isThere);
  }

  /** @param {Point} cell */
  idsAt({ x, y }) {
    return Object.keys(this.things).filter((id) => cellsOf(this.things[id]).some((cell) => cell.x === x && cell.y === y));
  }

  // Rules

  /** @param {string} placedId @returns {Rule[]} */
  rulesOf(placedId) {
    return find(this.world.placed, placedId)?.rules ?? thingOf(this.game, this.world, placedId)?.rules ?? [];
  }

  /**
   * Starts the matching rules of an object that are not running yet.
   * @param {string} placedId
   * @param {(trigger: import('./game.js').Trigger) => boolean} matches
   * @param {number} [index] in the list of runs, the end by default
   */
  fire(placedId, matches, index = this.play.runs.length) {
    const { runs } = this.play;
    const rules = this.rulesOf(placedId).filter(
      (rule) =>
        rule.blocks.length > 0 && matches(rule.trigger) &&
        !runs.some((run) => run.ruleId === rule.id && run.placedId === placedId && run.worldId === this.world.id),
    );
    runs.splice(index, 0, ...rules.map((rule) => ({
      worldId: this.world.id, placedId, ruleId: rule.id, waitsFor: null, mover: null, rest: rule.blocks,
    })));
  }

  /** @param {Run} run */
  isActive(run) {
    return run.worldId === this.world.id && run.waitsFor === null;
  }

  /** Works off blocks until all runs wait or the budget is spent. */
  work() {
    this.budget = MAX_BLOCKS_PER_TICK;
    const { runs } = this.play;
    /** Runs whose next block cannot start yet. */
    const busy = new Set();
    while (this.play.text === null) {
      const at = runs.findIndex((run) => this.isActive(run) && !busy.has(keyOf(run)));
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
        if (work.run(this, block, next, at) === 'busy') {
          runs[at] = run;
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
    for (const run of runs.filter((entry) => entry.worldId === this.world.id && matches(entry))) {
      const next = { ...run, waitsFor: null, mover: null };
      runs[runs.indexOf(run)] = next;
      this.finish(next);
    }
  }

  /** The object that a block means. @param {string|null} target @param {Run} run @returns {string|null} */
  idOf(target, run) {
    const id = target === 'self' ? run.placedId : target;
    return id !== null && Object.hasOwn(this.things, id) ? id : null;
  }

  /** All objects that a block means. @param {string|null} target @param {Run} run @returns {string[]} */
  idsOf(target, run) {
    const thingId = templateOf(target);
    if (thingId !== null) return this.world.placed.filter((placed) => placed.thingId === thingId).map(({ id }) => id);
    const id = this.idOf(target, run);
    return id === null ? [] : [id];
  }

  /** A block without target or property is skipped. @param {{ target: string|null, property: string|null }} block @param {Run} run */
  propertyOf({ target, property }, run) {
    const id = this.idOf(target, run);
    const type = id === null ? null : typeOfProperty(thingOf(this.game, this.world, id), property);
    if (id === null || property === null || type === null) return null;
    const { picture, isWalkable, values } = this.things[id];
    const value = property === 'picture' ? picture : property === 'walkable' ? isWalkable : values[property];
    return { id, property, type, value };
  }

  // Time

  /** The player has reached a cell. @param {Point} from where it stood before */
  arrive(from) {
    const { mover } = this.play;
    if (mover.x === from.x && mover.y === from.y) return;
    const standingAt = (/** @type {Point} */ cell) =>
      Object.keys(this.things).filter((id) => this.things[id].x === cell.x && this.things[id].y === cell.y);
    for (const id of standingAt(from)) this.fire(id, ({ kind }) => kind === 'leave');
    for (const id of standingAt(mover)) this.fire(id, ({ kind }) => kind === 'enter');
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

  /** Every movement has exactly one run that waits for it. */
  tickThings() {
    const moving = this.play.runs.filter((run) => run.worldId === this.world.id && run.waitsFor === 'motion' && run.mover !== 'player');
    for (const { mover } of moving) {
      const id = /** @type {string} */ (mover);
      this.things[id] = tickMotion(this.things[id], (cell) => this.isFree(cell, id));
      if (!this.things[id].motion) this.resume((run) => run.waitsFor === 'motion' && run.mover === id);
    }
  }

  /** @param {Direction|null} wanted */
  walk(wanted) {
    if (!wanted || this.play.text !== null || !isStanding(this.play.mover)) return;
    this.play.mover = startStep(this.play.mover, wanted, (cell) => this.isFree(cell));
  }

  /** @param {Direction|null} wanted */
  tick(wanted) {
    this.tickPlayer();
    this.tickThings();
    this.work();
    this.walk(wanted);
  }
}

/** @param {Run} run */
const keyOf = ({ placedId, ruleId }) => `${placedId}/${ruleId}`;

/**
 * What each kind of block does. atBeginning: it also counts before the first picture. The run already lacks the block.
 * @type {Record<Block['kind'], { atBeginning?: boolean, run: (stage: Stage, block: any, run: Run, at: number) => Outcome }>}
 */
const WORK = {
  if: {
    atBeginning: true,
    run(stage, block, run) {
      const found = stage.propertyOf(block, run);
      if (found) run.rest = [...block[compares(found.value, block) ? 'then' : 'else'], ...run.rest];
      return 'done';
    },
  },
  set: {
    atBeginning: true,
    run(stage, block, run, at) {
      const ids = stage.idsOf(block.target, run);
      stage.budget -= Math.max(0, ids.length - 1); // each object counts as a block
      // Rules that start here come one after the other in the order of the objects
      for (const id of ids.toReversed()) setProperty(stage, { ...block, target: id }, run, at);
      return 'done';
    },
  },
  say: {
    run(stage, block, run) {
      if (block.text.trim() === '') return 'done';
      stage.play.text = block.text;
      run.waitsFor = 'text';
      return 'done';
    },
  },
  move: {
    run(stage, block, run) {
      if (block.target === 'player') {
        const { mover } = stage.play;
        if (!isStanding(mover)) return 'busy';
        stage.play.mover = startMotion({ ...mover, facing: block.direction }, block, (cell) => stage.isFree(cell));
        if (stage.play.mover.motion) Object.assign(run, { waitsFor: 'motion', mover: 'player' });
        return 'done';
      }
      const id = stage.idOf(block.target, run);
      if (id === null) return 'done';
      if (stage.things[id].motion) return 'busy';
      stage.things[id] = startMotion(stage.things[id], block, (cell) => stage.isFree(cell, id));
      if (stage.things[id].motion) Object.assign(run, { waitsFor: 'motion', mover: id });
      return 'done';
    },
  },
};

/** For one object. @param {Stage} stage @param {any} block @param {Run} run @param {number} at place for rules that start @returns {void} */
function setProperty(stage, block, run, at) {
  const found = stage.propertyOf(block, run);
  if (!found) return;
  const { id, property, type, value: old } = found;
  const state = stage.things[id];
  if (type === 'picture') stage.things[id] = { ...state, picture: block.value };
  else if (property === 'walkable') stage.things[id] = { ...state, isWalkable: block.value };
  else {
    const value = block.mode === 'by' ? limitNumber(/** @type {number} */ (old) + block.value) : block.value;
    if (value === old) return;
    stage.things[id] = { ...state, values: { ...state.values, [property]: value } };
    // Before the blocks that follow, so that a door is open when the text about it appears
    stage.fire(id, (trigger) => trigger.kind === 'change' && trigger.propertyId === property, at);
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
 * The objects of a world as the game begins with them: rules for overridden values have taken effect.
 * @param {Pick<Game, 'things'>} game
 * @param {World} world
 * @returns {Record<string, ThingState>}
 */
export function beginThings(game, world) {
  const states = Object.fromEntries(
    world.placed.map((placed) => [placed.id, stateOf(/** @type {Thing} */ (find(game.things, placed.thingId)), placed)]),
  );
  const overridden = world.placed.filter(({ values }) => Object.keys(values).length > 0);
  if (!overridden.length) return states;
  const stage = new Stage(game, world, {
    worldId: world.id, mover: standAt({ x: 0, y: 0 }), worlds: { [world.id]: states }, runs: [], text: null, rest: 0,
  }, true);
  for (const { id, values } of overridden) {
    stage.fire(id, (trigger) => trigger.kind === 'change' && trigger.propertyId !== null && Object.hasOwn(values, trigger.propertyId));
    stage.work();
    stage.play.runs.length = 0; // an endless chain ends here
  }
  return stage.things;
}

/** @type {WeakMap<Game, Play['worlds']>} */
const beginnings = new WeakMap();
/** The objects of all worlds at the beginning, always the same ones for a game. @param {Game} game */
export function beginWorlds(game) {
  let worlds = beginnings.get(game);
  if (!worlds) beginnings.set(game, (worlds = Object.fromEntries(game.worlds.map((world) => [world.id, beginThings(game, world)]))));
  return worlds;
}

/** @param {Game} game @param {{ world: World, x: number, y: number }} start @returns {Play} */
export const beginPlay = (game, start) => ({
  worldId: start.world.id,
  mover: standAt(start),
  worlds: beginWorlds(game),
  runs: [],
  text: null,
  rest: 0,
});

/** @param {Game} game @param {Play} play */
const stageOf = (game, play) => new Stage(game, /** @type {World} */ (find(game.worlds, play.worldId)), play);

/** @param {Game} game @param {Play} play @param {Point} cell in the world of the play @param {string} [ownId] the object that wants to go there, else the player */
export const isFreeCell = (game, play, cell, ownId) => stageOf(game, play).isFree(cell, ownId);

/** The player has reached the cell to which it walks; rules that start there have not begun to work. @param {Game} game @param {Play} play @returns {Play} */
export function finishStep(game, play) {
  const { mover } = play;
  if (!mover.step) return play;
  const stage = stageOf(game, play);
  stage.play.mover = { ...mover, x: mover.step.x, y: mover.step.y, step: null };
  stage.arrive(mover);
  return stage.play;
}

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
  const stage = stageOf(game, play);
  stage.walk(wanted);
  let rest = play.rest + seconds;
  while (rest > TICK - PRECISION && stage.play.text === null) {
    rest -= TICK;
    stage.tick(wanted);
  }
  // A text ends the time of this frame, so that the result does not depend on its length
  return { ...stage.play, rest: stage.play.text === null ? Math.max(0, rest) : 0 };
}

/** The button A: closes the text, or speaks to the object in front of the standing player. @param {Game} game @param {Play} play @returns {Play} */
export function interact(game, play) {
  const stage = stageOf(game, play);
  if (play.text !== null) {
    stage.play.text = null;
    stage.resume((run) => run.waitsFor === 'text');
  } else {
    if (!isStanding(play.mover)) return play;
    const isTalk = (/** @type {import('./game.js').Trigger} */ { kind }) => kind === 'talk';
    const answers = (/** @type {string} */ entry) => stage.rulesOf(entry).some((rule) => isTalk(rule.trigger) && rule.blocks.length > 0);
    const id = stage.idsAt(nextCell(play.mover, play.mover.facing)).find(answers);
    if (id === undefined) return play;
    stage.fire(id, isTalk);
  }
  stage.work();
  return stage.play;
}

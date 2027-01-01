// From the running game to a save and back (decisions 0014, 0101). A save holds only what differs from the beginning of the game, so
// that it survives changes in the editor. Mechanisms: docs/architecture/game-view.md
import { DIRECTIONS, isActor } from './game.js';
import { beginItems } from './item.js';
import { NO_SONG, cellOfGoal, isSpeech, itemOf, mapBlocks, typeFor, withoutGoal, withoutProperty } from './logic.js';
import { cellsOf, headingOf } from './movement.js';
import { contains } from './paint.js';
import { beginLook, beginPlay, beginValues, beginWorlds, finishPassage, finishStep, isFigure, isFreeCell, isHere, isRestingRun } from './play.js';
import { startOf } from './start.js';
import { countGoals, templateById, templateOfTarget } from './template.js';
import { isSamePicture } from './thing.js';

/** @typedef {import('./game.js').Block} Block */
/** @typedef {import('./game.js').Cell} Cell */
/** @typedef {import('./game.js').Game} Game */
/** @typedef {import('./game.js').Save} Save */
/** @typedef {import('./game.js').SavedThing} SavedThing */
/** @typedef {import('./game.js').Template} Template */
/** @typedef {import('./game.js').World} World */
/** @typedef {import('./play.js').Play} Play */
/** @typedef {import('./play.js').Run} Run */
/** @typedef {import('./play.js').ThingState} ThingState */

const newestFirst = (/** @type {Save[]} */ saves) => saves.toSorted((a, b) => b.savedAt - a.savedAt);

/** The progress of a game; it goes on by itself. @param {Save[]} saves @returns {Save|undefined} */
export const latestSave = (saves) => newestFirst(saves.filter(({ mark }) => mark === null))[0];

/** The bookmarks, newest first. @param {Save[]} saves */
export const marksOf = (saves) => newestFirst(saves.filter(({ mark }) => mark !== null));

/** Automatic bookmarks that a game keeps. */
export const MAX_AUTO_MARKS = 3;

/** Automatic bookmarks that are too many, once the new one is there. @param {Save[]} saves @returns {string[]} ids */
export const surplusMarks = (saves) => marksOf(saves).filter(({ mark }) => mark === 'auto').slice(MAX_AUTO_MARKS).map(({ id }) => id);

/** The player did something between the two. Characters move by themselves, so what differs only in the worlds does not count. @param {Save} a @param {Save} b */
export const hasPlayed = (a, b) =>
  a.worldId !== b.worldId || a.x !== b.x || a.y !== b.y || a.facing !== b.facing || JSON.stringify(a.party) !== JSON.stringify(b.party);

/** Nothing has happened between the two, whenever they were stored. @param {Save} a @param {Save} b */
export const isSameProgress = (a, b) => JSON.stringify({ ...a, savedAt: 0 }) === JSON.stringify({ ...b, savedAt: 0 });

/**
 * Object without the empty entries, or null if none is left.
 * @template T
 * @param {[string, T|null][]} entries
 * @returns {Record<string, T>|null}
 */
function filled(entries) {
  const kept = entries.filter(([, value]) => value !== null);
  return kept.length ? /** @type {Record<string, T>} */ (Object.fromEntries(kept)) : null;
}

/** The entries that differ from the beginning. @template T @param {Record<string, T>} record @param {Record<string, T>} before @returns {Record<string, T>} */
const changedOf = (record, before) => Object.fromEntries(Object.entries(record).filter(([key, value]) => value !== before[key]));

/** @template T @param {Record<string, T>} record @param {string} key @returns {T|undefined} */
const own = (record, key) => (Object.hasOwn(record, key) ? record[key] : undefined);

/** @template {import('./movement.js').Body} T @param {T} body @param {import('./paint.js').Point} by @param {1|-1} sign @returns {T} */
const shifted = (body, by, sign) => {
  const move = (/** @type {import('./paint.js').Point} */ { x, y }) => ({ x: x + sign * by.x, y: y + sign * by.y });
  return { ...body, ...move(body), motion: body.motion && { ...body.motion, from: move(body.motion.from) } };
};

/** @param {Game} game @param {string} worldId */
const originOf = (game, worldId) => /** @type {World} */ (game.worlds.find(({ id }) => id === worldId)).origin;

/** @param {import('./paint.js').Point} a @param {import('./paint.js').Point} b */
const isSamePlace = (a, b) => a.x === b.x && a.y === b.y;

// Storing

/**
 * @param {Game} game
 * @param {Play} play
 * @param {{ id: string, savedAt: number, mark?: Save['mark'] }} fields
 * @returns {Save}
 */
export function toSave(game, play, { id, savedAt, mark = null }) {
  const { worldId, mover, look, worlds, runs, values, items, song } = finishStep(game, finishPassage(game, play));
  const beginning = beginWorlds(game);
  const member = { actorId: game.playerId, values: changedOf(values, beginValues(game)), items: changedOf(items, beginItems(game)), ...(look !== null && look !== beginLook(game) && { look }) };
  const isAtPlayer = (/** @type {string} */ key, /** @type {ThingState} */ state) =>
    key === worldId && cellsOf(state).some((cell) => isSamePlace(cell, mover));
  const { x, y, motion } = shifted(mover, originOf(game, worldId), -1);
  const changes = Object.entries(worlds).map(([key, things]) => [
    key,
    filled(Object.entries(things).map(([thingId, state]) => [
      thingId, differenceOf(state, beginning[key][thingId], originOf(game, key), isAtPlayer(key, state)),
    ])),
  ]);
  return {
    id, gameId: game.id, savedAt,
    party: game.playerId === null && !Object.keys(member.items).length ? [] : [member],
    worldId, x, y, facing: mover.facing, motion,
    worlds: filled(/** @type {[string, Record<string, SavedThing>|null][]} */ (changes)) ?? {},
    runs: withOpenFirst(runs),
    song,
    mark,
  };
}

/**
 * isAtPlayer: an object that has closed around the player, or into which it has arrived, is stored in any case, to tell it from one that the editor put there.
 * @param {ThingState} state @param {ThingState} before @param {import('./paint.js').Point} origin @param {boolean} isAtPlayer @returns {SavedThing|null}
 */
function differenceOf(state, before, origin, isAtPlayer) {
  const isAround = isAtPlayer && !state.isWalkable;
  if (state === before && !isAround) return null;
  const { picture, isWalkable, facing, look, values } = state;
  const { x, y, motion } = shifted(state, origin, -1);
  /** @type {SavedThing} */
  const saved = {};
  // Always as a pair, so that it stays a place that existed
  if (motion || !isSamePlace(state, before)) Object.assign(saved, { x, y });
  if (motion) saved.motion = motion;
  if (!isSamePicture(picture, before.picture)) saved.picture = picture;
  if (facing !== before.facing) saved.facing = facing;
  if (look !== before.look) saved.look = look;
  if (isAround || isWalkable !== before.isWalkable) saved.isWalkable = isWalkable;
  const changed = changedOf(values, before.values);
  if (Object.keys(changed).length) saved.values = changed;
  return Object.keys(saved).length ? saved : null;
}

/** The rule whose text is open comes first and shows it at once when the game goes on. @param {Run[]} runs @returns {Run[]} */
const withOpenFirst = (runs) => [
  ...runs.filter((run) => run.waitsFor === 'text').map((run) => ({ ...run, waitsFor: null })),
  ...runs.filter((run) => run.waitsFor !== 'text'),
];

// Resuming

/**
 * The game may have changed since: what the save says about something missing is ignored.
 * @param {Game} game
 * @param {Save} save
 * @param {number} [seed] see random.js
 * @returns {Play|null} null without a world
 */
export function resumePlay(game, save, seed = 0) {
  const start = startOf(game);
  if (!start) return null;
  let play = beginPlay(game, start, seed);
  play.worlds = Object.fromEntries(
    game.worlds.map((world) => [world.id, withChanges(game, world, play.worlds[world.id], own(save.worlds, world.id) ?? {})]),
  );
  play.values = withKnown(play.values, save.party[0]?.values ?? {});
  play.items = withKnown(play.items, save.party[0]?.items ?? {});
  const { look } = save.party[0] ?? {};
  if (look !== undefined && hasLook(templateById(game, game.playerId ?? undefined), look)) play.look = look;
  const world = game.worlds.find(({ id }) => id === save.worldId);
  if (world) {
    const { x, y, facing, motion } = shifted(save, world.origin, 1);
    /** Of objects that are not known to have closed around the player. Characters walk off again. */
    const others = Object.entries(play.worlds[world.id]).filter(([id, state]) => !isFigure(state) && own(own(save.worlds, world.id) ?? {}, id)?.isWalkable !== false);
    const around = { ...play, worldId: world.id, worlds: { ...play.worlds, [world.id]: Object.fromEntries(others) } };
    // A goal counts even if it was blocked later: the player arrives there all the same (decision 0064)
    const isGoal = contains(world, { x, y }) && countGoals(game, world.id, (place) => isSamePlace(place, save)) > 0;
    if (isGoal || isFreeCell(game, around, { x, y })) play = { ...play, worldId: world.id, song: isSong(game, save.song) ? save.song : null, mover: { ...play.mover, x, y, facing, motion } };
  }
  play.runs = save.runs.flatMap((run) => {
    const world = game.worlds.find(({ id }) => id === run.worldId);
    const placed = world?.placed.find(({ id }) => id === run.placedId);
    const template = templateById(game, placed?.thingId);
    if (!world || !placed || !template) return [];
    // Only a rule that is still there can start again
    if (run.repeats && !(placed.rules ?? template.rules).some(({ id, trigger }) => id === run.ruleId && trigger.kind === 'repeat')) return [];
    return [{ ...run, rest: mapBlocks(run.rest, (block) => usable(game, { template, world }, block)) }];
  });
  return withOpenText(game, withPairedMotions(game, play));
}

/** @param {Game} game @param {string|null} id */
const isSong = ({ songs }, id) => id === NO_SONG || songs.some((song) => song.id === id);

/** Saved values count for properties and items that are still there with the same type. @template {Record<string, any>} T @param {T} values @param {Record<string, any>} saved @returns {T} */
const withKnown = (values, saved) =>
  /** @type {T} */ (Object.fromEntries(Object.entries(values).map(([id, value]) => [id, typeof own(saved, id) === typeof value ? saved[id] : value])));

/** @param {Game} game @param {World} world @param {Record<string, ThingState>} states @param {Record<string, SavedThing>} saved */
const withChanges = (game, world, states, saved) =>
  Object.fromEntries(
    world.placed.map(({ id, thingId }) => {
      const changes = own(saved, id);
      const template = /** @type {Template} */ (changes && templateById(game, thingId));
      return [id, changes ? withChange(game, world, template, states[id], changes) : states[id]];
    }),
  );

/** @param {Game} game @param {World} world @param {Template} template @param {ThingState} state @param {SavedThing} saved @returns {ThingState} */
function withChange(game, world, template, state, { x, y, motion, picture, isWalkable, facing, look, values = {} }) {
  const next = { ...state, values: { ...state.values } };
  if (x !== undefined && y !== undefined) {
    const body = shifted({ x, y, motion: motion ?? null }, world.origin, 1);
    if (contains(world, body)) Object.assign(next, body);
  }
  if (picture !== undefined && !isFigure(next) && hasTile(game, picture)) next.picture = picture;
  if (isWalkable !== undefined) next.isWalkable = isWalkable;
  if (facing !== undefined && isFigure(next)) next.facing = facing;
  if (look !== undefined && hasLook(template, look)) next.look = look;
  for (const { id, initial } of template.properties) {
    const value = own(values, id);
    if (value !== undefined && typeof value === typeof initial) next.values[id] = value;
  }
  return next;
}

/** @param {Template|null|undefined} template @param {any} look */
const hasLook = (template, look) => Boolean(template && isActor(template) && template.looks.some(({ id }) => id === look));

/** An empty picture counts too. @param {Game} game @param {Cell|null} picture */
const hasTile = ({ tilesets }, picture) =>
  picture === null ||
  tilesets.some(({ id, usage, tiles }) => id === picture.tilesetId && usage === 'world' && tiles.some((tile) => tile.id === picture.tileId));

/** As if the editor had cleaned the block when it changed the game. @param {Game} game @param {{ template: Template, world: World }} owner @param {Block} block @returns {Block} */
function usable(game, owner, block) {
  if (block.kind === 'goto') {
    const world = game.worlds.find(({ id }) => id === block.worldId);
    return world && contains(world, cellOfGoal(world, block)) ? block : withoutGoal(block);
  }
  const hasItem = (/** @type {string} */ id) => game.items.some((item) => item.id === id);
  if (block.kind === 'give') return block.itemId === null || hasItem(block.itemId) ? block : { ...block, itemId: null };
  if (block.kind === 'sound') return game.sounds.some(({ id }) => id === block.soundId) ? block : { ...block, soundId: null };
  if (block.kind === 'music') return isSong(game, block.songId) ? block : { ...block, songId: null };
  if (!('property' in block)) return block;
  const itemId = itemOf(block.property);
  if (itemId !== null && (block.kind !== 'if' || !hasItem(itemId))) return withoutProperty(block);
  const template = templateOfTarget(game, owner, block.target);
  const type = typeFor(block.target, template, block.property);
  if (type === 'picture' && (block.value === null || typeof block.value === 'object')) {
    return hasTile(game, block.value) ? block : { ...block, value: null };
  }
  if (type === 'look') return hasLook(template, block.value) ? block : { ...block, value: null };
  if (type === 'direction') {
    const isDirection = DIRECTIONS.some((direction) => direction === block.value);
    const isFitting = block.kind === 'set'
      ? block.mode === 'to' && (isDirection || (block.target !== 'player' && block.value === 'toPlayer'))
      : block.compare === 'is' && isDirection;
    return isFitting ? block : withoutProperty(block);
  }
  const isWord = type === 'number' || (block.kind === 'if' ? block.compare === 'is' : block.mode === 'to');
  return type !== null && typeof block.value === type && isWord ? block : withoutProperty(block);
}

/** A movement goes on if the world does not block its next cell and exactly one run waits for it; everything else stands still. @param {Game} game @param {Play} play @returns {Play} */
function withPairedMotions(game, play) {
  /** By world, movers that go on. @type {Record<string, Set<string>>} */
  const going = Object.fromEntries(game.worlds.map(({ id }) => [id, new Set()]));
  const runs = play.runs.map((run) => {
    const { worldId, mover, waitsFor } = run;
    if (waitsFor !== 'motion' || mover === null) return run;
    const isPlayer = mover === 'player';
    const inWorld = isPlayer ? play.worldId : worldId;
    const body = isPlayer ? (isHere(play, run) ? play.mover : undefined) : own(play.worlds[worldId], mover);
    // Objects and the player do not count: they may have come there after the movement began
    const isGoing =
      body?.motion && !going[inWorld].has(mover) &&
      isFreeCell(game, { ...play, worldId: inWorld, worlds: { [inWorld]: {} } }, headingOf(/** @type {any} */ (body)));
    if (isGoing) going[inWorld].add(mover);
    return isGoing ? run : { ...run, waitsFor: null, mover: null, ticks: 0 };
  });
  const settle = (/** @type {Record<string, ThingState>} */ things, /** @type {Set<string>} */ movers) =>
    Object.fromEntries(Object.entries(things).map(([id, state]) => [id, state.motion && !movers.has(id) ? { ...state, motion: null } : state]));
  return {
    ...play,
    mover: going[play.worldId].has('player') ? play.mover : { ...play.mover, motion: null },
    worlds: Object.fromEntries(Object.entries(play.worlds).map(([id, things]) => [id, settle(things, going[id])])),
    runs: runs.filter(({ rest, waitsFor }) => rest.length > 0 || waitsFor !== null),
  };
}

/** @param {Game} game @param {Play} play @returns {Play} */
function withOpenText(game, play) {
  const [run, ...others] = play.runs;
  const block = run?.rest[0];
  if (!isSpeech(block) || run.waitsFor !== null || !isHere(play, run) || isRestingRun(game, play, run)) return play;
  return { ...play, text: block.text, runs: [{ ...run, waitsFor: 'text' }, ...others] };
}

// Sounds and songs of a game (decision 0099). As in template.js: every function on a game returns a new one, or the same if nothing changes.
import { cleanName, copyName } from './game.js';
import { mapSame, moveEntry } from './list.js';
import { NO_SONG } from './logic.js';
import { changeBlocks, sumOf, usesOf, withFields } from './template.js';

/** @typedef {import('./game.js').Game} Game */
/** @typedef {import('./game.js').Sound} Sound */
/** @typedef {import('./game.js').Song} Song */
/** Which list of the game. @typedef {'sounds'|'songs'} SoundKind */
/** What makes a sound, without name and volume. @typedef {Pick<Sound, 'pitch'|'length'|'slide'|'noise'|'steps'|'duty'>} Recipe */

export const LIMITS = Object.freeze({
  pitch: { min: 24, max: 96 }, length: { min: 40, max: 1500 }, slide: { min: -24, max: 24 }, noise: { min: 0, max: 100 }, volume: { min: 0, max: 100 },
});
/** Share of a wave that is "high", in percent. */
export const DUTIES = Object.freeze([25, 50]);
export const MAX_STEPS = 8;
/** Bytes of a song; a file of this size plays for hours. */
export const MAX_SONG_SIZE = 500_000;
const DEFAULT_VOLUME = 70;
/** Milliseconds of the shortest part of a song. */
export const MIN_RANGE = 200;

/** @param {Partial<Recipe>} fields @returns {Recipe} */
const recipe = (fields) => ({ pitch: 60, length: 200, slide: 0, noise: 0, steps: [0], duty: 50, ...fields });
/** @type {readonly { name: string, recipe: Recipe }[]} */
export const PRESETS = Object.freeze([
  { name: 'Knopf', recipe: recipe({ pitch: 72, length: 60, slide: -5 }) },
  { name: 'Tür', recipe: recipe({ pitch: 45, length: 350, slide: 7, noise: 50 }) },
  { name: 'Sprung', recipe: recipe({ pitch: 60, length: 200, slide: 14, duty: 25 }) },
  { name: 'Fundstück', recipe: recipe({ pitch: 72, length: 400, steps: [0, 4, 7, 12] }) },
  { name: 'Schritt', recipe: recipe({ pitch: 52, length: 60, noise: 100 }) },
  { name: 'Platschen', recipe: recipe({ pitch: 64, length: 450, slide: -12, noise: 85 }) },
  { name: 'Portal', recipe: recipe({ pitch: 55, length: 800, slide: 5, noise: 10, steps: [0, 3, 7, 10, 12, 15], duty: 25 }) },
  { name: 'Fehler', recipe: recipe({ pitch: 48, length: 300, slide: -2, steps: [0, -4] }) },
  { name: 'Glocke', recipe: recipe({ pitch: 84, length: 900, duty: 25 }) },
]);

/** Another sound each time. @param {() => number} random 0 to 1 @returns {Recipe} */
export function randomRecipe(random) {
  const between = (/** @type {number} */ min, /** @type {number} */ max) => Math.round(min + random() * (max - min));
  const steps = random() < 0.5 ? [0] : Array.from({ length: between(2, 5) }, (_, at) => (at ? between(-12, 12) : 0));
  return { pitch: between(40, 84), length: between(60, 700), slide: between(-18, 18), noise: random() < 0.5 ? 0 : between(10, 100), steps, duty: random() < 0.5 ? 25 : 50 };
}

/** @param {Recipe} a @param {Recipe} b */
export const isSameRecipe = (a, b) =>
  a.pitch === b.pitch && a.length === b.length && a.slide === b.slide && a.noise === b.noise && a.duty === b.duty && a.steps.join() === b.steps.join();

/** @param {string} name @param {import('./game.js').NewId} newId @returns {Sound} */
export const createSound = (name, newId) => ({ id: newId(), name: cleanName(name), volume: DEFAULT_VOLUME, ...PRESETS[0].recipe });
/** @param {string} name @param {Uint8Array} midi @param {import('./game.js').NewId} newId @returns {Song} */
export const createSong = (name, midi, newId) => ({ id: newId(), name: cleanName(name) || 'Musik', volume: DEFAULT_VOLUME, midi, range: null });

/** Milliseconds of a whole song. @param {{ length: number }} score */
export const lengthOf = ({ length }) => Math.ceil(length * 1000);

/**
 * Moves one edge of the part that is played; the other one stays.
 * @param {{ length: number }} score @param {import('./game.js').SongRange|null} range @param {keyof import('./game.js').SongRange} edge @param {number} seconds
 * @returns {import('./game.js').SongRange|null} the same if nothing changes, null for the whole song
 */
export function moveEdge(score, range, edge, seconds) {
  const all = { from: 0, to: lengthOf(score) };
  const now = range ?? all;
  const wanted = Math.round(seconds * 1000);
  const next = edge !== 'to'
    ? { from: Math.max(0, Math.min(now.to - MIN_RANGE, wanted)), to: now.to }
    : { from: now.from, to: Math.min(all.to, Math.max(now.from + MIN_RANGE, wanted)) };
  if (next.from < 0 || (next.from === now.from && next.to === now.to)) return range;
  return next.from === 0 && next.to >= Math.floor(score.length * 1000) ? null : next;
}

/** @param {Game} game @param {SoundKind} kind @param {Sound|Song} entry @returns {Game} */
export const addSound = (game, kind, entry) => ({ ...game, [kind]: [...game[kind], entry] });

/** @param {Game} game @param {SoundKind} kind @param {string} id @param {(entry: any) => any} change null drops it */
const changeSound = (game, kind, id, change) => withFields(game, { [kind]: mapSame(/** @type {any[]} */ (game[kind]), (entry) => (entry.id === id ? change(entry) : entry)) });

/** An empty name changes nothing. @param {Game} game @param {SoundKind} kind @param {string} id @param {Partial<Omit<Sound & Song, 'id'|'midi'>>} fields */
export const editSound = (game, kind, id, { name, ...fields }) =>
  changeSound(game, kind, id, (entry) => withFields(entry, name === undefined ? fields : { ...fields, name: cleanName(name) || entry.name }));

/** Puts a copy right behind the original. @param {Game} game @param {SoundKind} kind @param {string} id @param {string} copyId @returns {Game} */
export function duplicateSound(game, kind, id, copyId) {
  const list = /** @type {any[]} */ (game[kind]);
  const at = list.findIndex((entry) => entry.id === id);
  return at < 0 ? game : { ...game, [kind]: list.toSpliced(at + 1, 0, { ...list[at], id: copyId, name: copyName(list[at].name) }) };
}

/** @param {Game} game @param {SoundKind} kind @param {string} id @param {number} gap as in moveEntry @returns {Game} */
export const moveSound = (game, kind, id, gap) => ({ ...game, [kind]: moveEntry(/** @type {any[]} */ (game[kind]), id, gap) });

/** @param {SoundKind} kind @param {string} id @returns {import('./template.js').Matches} */
const plays = (kind, id) => (block) => (kind === 'sounds' ? block.kind === 'sound' && block.soundId === id : block.kind === 'music' && block.songId === id);

/** What loses it. @param {Game} game @param {SoundKind} kind @param {string} id */
export const soundUses = (game, kind, id) => ({
  blocks: sumOf(usesOf(game, plays(kind, id))), worlds: kind === 'songs' ? game.worlds.filter(({ songId }) => songId === id) : [],
});

/** Blocks that play it stay with an empty slot, worlds get silent. @param {Game} game @param {SoundKind} kind @param {string} id */
export function removeSound(game, kind, id) {
  const emptied = changeBlocks(game, plays(kind, id), (block) => /** @type {import('./game.js').Block} */ ({ ...block, [kind === 'sounds' ? 'soundId' : 'songId']: null }));
  const silent = kind === 'songs' ? withFields(emptied, { worlds: mapSame(emptied.worlds, (world) => (world.songId === id ? { ...world, songId: null } : world)) }) : emptied;
  return changeSound(silent, kind, id, () => null);
}

/** @param {Game} game @param {string} worldId @param {string|null} songId */
export const setWorldSong = (game, worldId, songId) =>
  withFields(game, { worlds: mapSame(game.worlds, (world) => (world.id === worldId ? withFields(world, { songId }) : world)) });

/** What is to be heard: the song of the last "Spiele Musik" in this world, else that of the world. @param {Game} game @param {Pick<import('./play.js').Play, 'song'|'worldId'>} play @returns {Song|null} */
export function songOf({ songs, worlds }, { song, worldId }) {
  if (song === NO_SONG) return null;
  const id = song ?? worlds.find((world) => world.id === worldId)?.songId;
  return songs.find((entry) => entry.id === id) ?? null;
}

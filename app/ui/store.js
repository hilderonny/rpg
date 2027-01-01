// State of the app and everything that changes it. Records are replaced, never modified.
import { computed, ref, shallowRef } from '../vendor/vue.esm-browser.prod.js';
import { EXAMPLE_ID, createExample } from '../domain/example.js';
import { decodeGame, encodeGame, fileName } from '../domain/file.js';
import { copyGame, createGame, renameGame } from '../domain/game.js';
import { latestSave, marksOf, surplusMarks } from '../domain/save.js';
import { openDatabase } from '../storage/db.js';
import { downloadText } from '../storage/files.js';
import { fileTime } from './texts.js';

/** @typedef {import('../storage/db.js').GameRecord} GameRecord */
/** @typedef {import('../domain/game.js').Game} Game */
/** @typedef {import('../domain/game.js').GameWithSaves} GameWithSaves */
/** @typedef {import('../domain/game.js').Save} Save */

const SAVE_FAILED =
  'Speichern hat nicht geklappt. Vielleicht ist der Speicher des Geräts voll. Exportiere deine Spiele, damit nichts verloren geht.';

/** @type {import('../vendor/vue.esm-browser.prod.js').ShallowRef<GameRecord[]>} */
const records = shallowRef([]);
/** The saves of each game with its bookmarks, by its id. @type {import('../vendor/vue.esm-browser.prod.js').ShallowRef<Map<string, Save[]>>} */
const saves = shallowRef(new Map());
/** Counts changes of `records` and `saves`, to notice one made while reading the database. */
let revision = 0;
export const ready = ref(false);
/** The database cannot be opened. */
export const blocked = ref(false);
/** Message for the user, shown as a dialog. */
export const problem = ref('');
export const now = ref(Date.now());

/** Newest change first; an untouched example game (modifiedAt 0) comes last. */
export const games = computed(() => [...records.value].sort((a, b) => b.modifiedAt - a.modifiedAt));

/** @type {Awaited<ReturnType<typeof openDatabase>>} */
let db;
let persistenceAsked = false;
/** Tells other windows of the app that the database has changed: 'changed', or 'saves' if only those have. */
const channel = new BroadcastChannel('hilderonny-rpg');

export const newId = () => crypto.randomUUID();
/** Beginning of the chance in a game, see domain/random.js. */
export const newSeed = () => Math.floor(Math.random() * 2 ** 32);
/** @param {string} id */
export const findGame = (id) => records.value.find((record) => record.id === id);
/** @param {string} gameId */
const savesOf = (gameId) => saves.value.get(gameId) ?? [];
/** The progress. @param {string} gameId */
export const findSave = (gameId) => latestSave(savesOf(gameId));
/** The bookmarks, newest first. @param {string} gameId */
export const findMarks = (gameId) => marksOf(savesOf(gameId));

/** @param {unknown} error */
function reportSaving(error) {
  console.error(error);
  problem.value = SAVE_FAILED;
}

/** @param {unknown} error */
function reportReading(error) {
  console.error(error);
  problem.value = 'Lesen hat nicht geklappt. Lade die App neu und versuche es noch einmal.';
}

/** @returns {GameRecord} modifiedAt 0 = as supplied */
const exampleRecord = () => ({ id: EXAMPLE_ID, game: createExample(), modifiedAt: 0, exportedAt: null });

export async function start() {
  try {
    db = await openDatabase(exampleRecord);
    records.value = await db.loadGames();
    receiveSaves(await db.loadAllSaves());
    ready.value = true;
  } catch (error) {
    console.error(error);
    blocked.value = true;
    problem.value = 'Der Speicher dieses Browsers lässt sich nicht öffnen. Im privaten Modus ist er oft gesperrt.';
    return;
  }
  document.addEventListener('visibilitychange', () => {
    now.value = Date.now();
    if (!document.hidden) reload();
  });
  channel.onmessage = ({ data }) => (data === 'saves' ? reloadSaves() : reload());
  setInterval(() => (now.value = Date.now()), 60_000);
}

/** Takes over changes of other windows. */
async function reload() {
  const before = revision;
  try {
    const [loaded, loadedSaves] = await Promise.all([db.loadGames(), db.loadAllSaves()]);
    if (revision !== before) return await reload();
    records.value = loaded.map(keepKnown);
    receiveSaves(loadedSaves);
  } catch (error) {
    reportReading(error);
  }
}

/** While another window is playing; games are too large to read them every second. */
async function reloadSaves() {
  const before = revision;
  try {
    const loaded = await db.loadAllSaves();
    if (revision !== before) return await reloadSaves();
    receiveSaves(loaded);
  } catch (error) {
    reportReading(error);
  }
}

/** Unchanged ones stay the same objects. @param {Save[]} loaded */
function receiveSaves(loaded) {
  const known = new Map([...saves.value.values()].flat().map((save) => [save.id, save]));
  const same = (/** @type {Save} */ save) => (known.get(save.id)?.savedAt === save.savedAt ? /** @type {Save} */ (known.get(save.id)) : save);
  /** @type {Map<string, Save[]>} */
  const next = new Map();
  for (const save of loaded) next.set(save.gameId, [...(next.get(save.gameId) ?? []), same(save)]);
  saves.value = next;
}

/** @param {string} gameId @param {Save[]} list all of the game */
function showSaves(gameId, list) {
  revision++;
  saves.value = new Map(saves.value).set(gameId, list);
}

/** @param {string} gameId @param {Save[]} added @param {string[]} [removed] ids */
const changedSaves = (gameId, added, removed = []) => [
  ...savesOf(gameId).filter(({ id }) => !removed.includes(id) && !added.some((save) => save.id === id)),
  ...added,
];

/** An unchanged game stays the same object, so that nothing is drawn again. @param {GameRecord} loaded */
function keepKnown(loaded) {
  const known = findGame(loaded.id);
  if (known?.modifiedAt !== loaded.modifiedAt) return loaded;
  return known.exportedAt === loaded.exportedAt ? known : { ...loaded, game: known.game };
}

/** @param {string} id */
function hide(id) {
  revision++;
  records.value = records.value.filter((record) => record.id !== id);
}

/** In one go, so that nobody sees the game missing. @param {GameRecord} record */
function show(record) {
  revision++;
  records.value = [...records.value.filter((entry) => entry.id !== record.id), record];
}

function askForPersistence() {
  if (persistenceAsked) return;
  persistenceAsked = true;
  navigator.storage?.persist?.().catch(() => {});
}

/**
 * Stores a game with its saves at once.
 * @param {GameWithSaves} content
 * @param {Partial<GameRecord>} [fields]
 */
async function add({ game, saves: added }, fields) {
  const record = { id: game.id, game, modifiedAt: Date.now(), exportedAt: null, ...fields };
  try {
    await db.putGameWithSaves(record, added);
    showSaves(game.id, added);
    show(record);
    channel.postMessage('changed');
    askForPersistence();
  } catch (error) {
    reportSaving(error);
  }
}

/**
 * Changes a stored game at once.
 * @param {string} id
 * @param {(stored: GameRecord|undefined) => GameRecord|null} update null: leave it
 * @returns {Promise<'saved'|'refused'|'failed'>} failed: the user knows
 */
async function update(id, update) {
  try {
    const record = await db.updateGame(id, update);
    if (!record) return 'refused';
    show(keepKnown(record));
    channel.postMessage('changed');
    askForPersistence();
    return 'saved';
  } catch (error) {
    reportSaving(error);
    return 'failed';
  }
}

/** Different from the last one in any case, because it tells versions apart. @param {GameRecord|undefined} stored */
const timeAfter = (stored) => Math.max(Date.now(), (stored?.modifiedAt ?? 0) + 1);

/**
 * Stores a game from the editors. Refused if another window has stored or deleted it since it was read here.
 * @param {string} id
 * @param {Game} game
 * @param {boolean} overwrite never refuse
 */
export async function saveGame(id, game, overwrite) {
  const known = findGame(id)?.modifiedAt;
  const result = await update(id, (stored) =>
    overwrite || (stored && stored.modifiedAt === known)
      ? { id, game, modifiedAt: timeAfter(stored), exportedAt: stored?.exportedAt ?? null }
      : null,
  );
  if (result === 'refused') await reload();
  return result;
}

/** @param {string} name */
export const addGame = (name) => add({ game: createGame(name, newId), saves: [] });

/** @param {string} id @param {string} name */
export const rename = (id, name) =>
  update(id, (stored) => (stored ? { ...stored, game: renameGame(stored.game, name), modifiedAt: timeAfter(stored) } : null));

/**
 * Stores the progress of a game, unless it has been deleted in another window. The cards know it at once.
 * @param {Save} save
 * @param {boolean} isQuiet without a message if it fails
 * @returns {Promise<boolean>} false: failed
 */
export async function storeSave(save, isQuiet) {
  const { gameId } = save;
  if (!findGame(gameId)) return true;
  const before = savesOf(gameId).filter(({ id }) => id === save.id);
  showSaves(gameId, changedSaves(gameId, [save]));
  try {
    await db.putSave(save);
    channel.postMessage('saves');
    askForPersistence();
    if (!findGame(gameId)) await db.deleteSaves(gameId); // deleted meanwhile
    return true;
  } catch (error) {
    if (savesOf(gameId).includes(save)) showSaves(gameId, changedSaves(gameId, before, [save.id]));
    if (isQuiet) console.error(error);
    else reportSaving(error);
    return false;
  }
}

/** @param {string} gameId @param {Save[]} added @param {string[]} [removed] ids @returns {Promise<boolean>} false: failed, the user knows */
async function changeSaves(gameId, added, removed = []) {
  if (!findGame(gameId)) return true;
  try {
    await db.changeSaves(added, removed);
    showSaves(gameId, changedSaves(gameId, added, removed));
    channel.postMessage('saves');
    return true;
  } catch (error) {
    reportSaving(error);
    return false;
  }
}

/** Keeps a bookmark; the oldest automatic ones make room. @param {Save} mark @param {string[]} [replaced] ids of saves that it replaces @returns {Promise<boolean>} false: failed, the user knows */
export const addMark = (mark, replaced = []) =>
  changeSaves(mark.gameId, [mark], [...replaced, ...surplusMarks(changedSaves(mark.gameId, [mark]))]);

/** @param {Save} mark @returns {Promise<boolean>} false: failed, the user knows */
export const removeMark = ({ gameId, id }) => changeSaves(gameId, [], [id]);

/** The game begins again; its progress stays as an automatic bookmark. @param {string} gameId @returns {Promise<boolean>} false: failed, the user knows */
export async function endSave(gameId) {
  const save = findSave(gameId);
  // A new id: another window may still be playing with the old one
  return !save || addMark({ ...save, id: newId(), mark: 'auto' }, [save.id]);
}

/** @param {string} id @returns {Promise<Save[]|null>} null: failed, the user knows */
async function loadSaves(id) {
  try {
    return await db.loadSaves(id);
  } catch (error) {
    reportReading(error);
    return null;
  }
}

/** @param {GameRecord} record */
export async function duplicate(record) {
  const own = await loadSaves(record.id);
  if (own) await add(copyGame({ game: record.game, saves: own }, newId));
}

/** @param {string} id */
export async function remove(id) {
  const record = findGame(id);
  if (!record) return;
  hide(id);
  try {
    await db.deleteGame(id);
    channel.postMessage('changed');
  } catch (error) {
    show(record);
    reportSaving(error);
  }
}

/** Adds the supplied example game; an existing one stays. */
export async function restoreExample() {
  const example = createExample();
  const game = findGame(EXAMPLE_ID) ? { ...example, id: newId() } : example;
  await add({ game, saves: [] }, game.id === EXAMPLE_ID ? { modifiedAt: 0 } : {});
}

/** @param {string} id @param {Game} [unsaved] goes into the file instead of the stored game, when storing is not possible */
export async function exportGame(id, unsaved) {
  const record = findGame(id);
  const own = record && (await loadSaves(id));
  if (!own) return;
  downloadText(`${fileTime(Date.now())} ${fileName(record.game)}`, encodeGame({ game: unsaved ?? record.game, saves: own }));
  if (unsaved) return;
  await update(id, (stored) => (stored?.modifiedAt === record.modifiedAt ? { ...stored, exportedAt: Date.now() } : null));
}

/** @param {string} text @returns {GameWithSaves} throws GameFileError */
export const readGameFile = decodeGame;

/** The file it came from counts as its export. @param {GameWithSaves} content */
export function importGame(content) {
  const time = Date.now();
  return add(content, { modifiedAt: time, exportedAt: time });
}

/** @param {GameWithSaves} content */
export const importCopy = (content) => importGame(copyGame(content, newId));

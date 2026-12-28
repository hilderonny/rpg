// State of the app and everything that changes it. Records are replaced, never modified.
import { computed, ref, shallowRef } from '../vendor/vue.esm-browser.prod.js';
import { EXAMPLE_ID, createExample } from '../domain/example.js';
import { decodeGame, encodeGame, fileName } from '../domain/file.js';
import { copyGame, createGame, renameGame } from '../domain/game.js';
import { createAutosave } from '../storage/autosave.js';
import { openDatabase } from '../storage/db.js';
import { downloadText } from '../storage/files.js';

/** @typedef {import('../storage/db.js').GameRecord} GameRecord */
/** @typedef {import('../domain/game.js').Game} Game */
/** @typedef {import('../domain/game.js').GameWithSaves} GameWithSaves */

const SAVE_FAILED =
  'Speichern hat nicht geklappt. Vielleicht ist der Speicher des Geräts voll. Exportiere deine Spiele, damit nichts verloren geht.';

/** @type {import('../vendor/vue.esm-browser.prod.js').ShallowRef<GameRecord[]>} */
const records = shallowRef([]);
/** Counts changes of `records`, to notice one made while reading the database. */
let revision = 0;
export const ready = ref(false);
/** The database cannot be opened. */
export const blocked = ref(false);
/** Every change is in the database. */
export const saved = ref(true);
/** Message for the user, shown as a dialog. */
export const problem = ref('');
export const now = ref(Date.now());

/** Newest change first; an untouched example game (modifiedAt 0) comes last. */
export const games = computed(() => [...records.value].sort((a, b) => b.modifiedAt - a.modifiedAt));

/** @type {Awaited<ReturnType<typeof openDatabase>>} */
let db;
let persistenceAsked = false;
/** Tells other windows of the app that the database has changed. */
const channel = new BroadcastChannel('hilderonny-rpg');

const autosave = createAutosave(async (/** @type {GameRecord} */ record) => {
  await db.putGame(record);
  saved.value = !autosave.hasUnsaved();
  channel.postMessage('changed');
}, reportSaving);

export const newId = () => crypto.randomUUID();
/** @param {string} id */
export const findGame = (id) => records.value.find((record) => record.id === id);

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
    ready.value = true;
  } catch (error) {
    console.error(error);
    blocked.value = true;
    problem.value = 'Der Speicher dieses Browsers lässt sich nicht öffnen. Im privaten Modus ist er oft gesperrt.';
    return;
  }
  addEventListener('pagehide', autosave.flush);
  document.addEventListener('visibilitychange', () => {
    now.value = Date.now();
    if (document.hidden) autosave.flush();
    else reload();
  });
  channel.onmessage = reload;
  setInterval(() => (now.value = Date.now()), 60_000);
}

/** Takes over changes of other windows; own unsaved changes come first. */
async function reload() {
  await autosave.flush();
  if (autosave.hasUnsaved()) return;
  const before = revision;
  try {
    const loaded = await db.loadGames();
    if (revision === before) records.value = loaded.map(keepKnown);
    else await reload();
  } catch (error) {
    reportReading(error);
  }
}

/** Unchanged records stay the same objects, so that nothing is drawn again and undo goes on. @param {GameRecord} loaded */
function keepKnown(loaded) {
  const known = findGame(loaded.id);
  return known?.modifiedAt === loaded.modifiedAt && known.exportedAt === loaded.exportedAt ? known : loaded;
}

/** The waiting change of a game that is deleted or replaced. @param {string} id */
function forgetWaiting(id) {
  autosave.cancel(id);
  saved.value = !autosave.hasUnsaved();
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
async function add({ game, saves }, fields) {
  const record = { id: game.id, game, modifiedAt: Date.now(), exportedAt: null, ...fields };
  forgetWaiting(game.id);
  try {
    await db.putGameWithSaves(record, saves);
    show(record);
    channel.postMessage('changed');
    askForPersistence();
  } catch (error) {
    reportSaving(error);
  }
}

/** Changes a game; saved after a short pause. @param {string} id @param {(game: Game) => Game} change */
export function changeGame(id, change) {
  const record = findGame(id);
  if (!record) return;
  const changed = { ...record, game: change(record.game), modifiedAt: Date.now() };
  show(changed);
  saved.value = false;
  autosave.schedule(changed);
  askForPersistence();
}

/** @param {string} name */
export const addGame = (name) => add({ game: createGame(name, newId), saves: [] });

/** @param {string} id @param {string} name */
export const rename = (id, name) => changeGame(id, (game) => renameGame(game, name));

/** @param {string} id @returns {Promise<import('../domain/game.js').Save[]|null>} null: failed, the user knows */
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
  const saves = await loadSaves(record.id);
  if (saves) await add(copyGame({ game: record.game, saves }, newId));
}

/** @param {string} id */
export async function remove(id) {
  const record = findGame(id);
  if (!record) return;
  forgetWaiting(id);
  hide(id); // first, so that nothing saves it again meanwhile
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

/** @param {string} id */
export async function exportGame(id) {
  const record = findGame(id);
  const saves = record && (await loadSaves(id));
  if (!saves) return;
  const current = findGame(id); // may have changed or be gone after waiting
  downloadText(fileName(record.game), encodeGame({ game: (current ?? record).game, saves }));
  if (!current) return;
  const exported = { ...current, exportedAt: Date.now() };
  show(exported);
  autosave.schedule(exported);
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

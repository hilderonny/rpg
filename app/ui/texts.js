// Texts that depend on data. Pure: the current time is passed in.

const DAY = 24 * 60 * 60 * 1000;
const EXPORT_REMINDER = 7 * DAY;

/** Calendar days between two times. @param {number} from @param {number} to */
function daysBetween(from, to) {
  const start = (time) => new Date(time).setHours(0, 0, 0, 0);
  return Math.max(0, Math.round((start(to) - start(from)) / DAY));
}

/** @param {number} time @param {number} now */
export function changeText(time, now) {
  const date = new Date(time);
  const clock = date.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  const days = daysBetween(time, now);
  if (days === 0) return `Heute, ${clock}`;
  if (days === 1) return `Gestern, ${clock}`;
  return date.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** Start of an export's file name in local time, so that several exports sort by age. @param {number} time */
export function fileTime(time) {
  const date = new Date(time);
  const parts = [date.getMonth() + 1, date.getDate(), date.getHours(), date.getMinutes()];
  return [date.getFullYear(), ...parts.map((part) => String(part).padStart(2, '0'))].join('-');
}

/** @param {number} time @param {number} now */
export function saveText(time, now) {
  const text = changeText(time, now);
  return `Spielstand ${daysBetween(time, now) < 2 ? `von ${text.toLowerCase()}` : `vom ${text}`}`;
}

/** What replacing a game does to the save; empty if there is none. @param {number|undefined} here times of the saves @param {number|undefined} inFile @param {number} now */
export function replacedSaveText(here, inFile, now) {
  if (here === undefined && inFile === undefined) return '';
  const text = (/** @type {number|undefined} */ time) => (time === undefined ? 'kein Spielstand' : saveText(time, now));
  return `Auf diesem Gerät: ${text(here)}. In der Datei: ${text(inFile)}.`;
}

/** @param {number|null} time @param {number} now */
export function exportText(time, now) {
  if (time === null) return 'Noch nie exportiert';
  const days = daysBetween(time, now);
  if (days === 0) return 'Export heute';
  if (days === 1) return 'Export gestern';
  return `Export vor ${days} Tagen`;
}

/**
 * Changed, and the last export is missing or older than 7 days (decision 0039).
 * @param {{ modifiedAt: number, exportedAt: number|null }} record
 * @param {number} now
 */
export const needsExport = ({ modifiedAt, exportedAt }, now) =>
  exportedAt === null ? modifiedAt > 0 : modifiedAt > exportedAt && now - exportedAt >= EXPORT_REMINDER;

/** @param {number} count @param {string} one @param {string} many */
export const countText = (count, one, many) => `${count} ${count === 1 ? one : many}`;

const NUMBERS = ['Kein', 'Ein', 'Zwei', 'Drei', 'Vier', 'Fünf', 'Sechs', 'Sieben', 'Acht', 'Neun', 'Zehn', 'Elf', 'Zwölf'];

/** Number at the start of a sentence. @param {number} count */
const numberText = (count) => NUMBERS[count] ?? String(count);

/** @param {number} count tiles that use a colour @param {boolean} [inDesign] the dialogues use it too */
export function colorUseText(count, inDesign = false) {
  if (count === 0) return inDesign ? 'Die Dialoge benutzen diese Farbe und ändern sich mit.' : 'Noch kein Tile benutzt diese Farbe.';
  const dialogues = inDesign ? ' Auch die Dialoge benutzen sie.' : '';
  if (count === 1) return `Ein Tile benutzt diese Farbe und ändert sich mit.${dialogues}`;
  return `${numberText(count)} Tiles benutzen diese Farbe und ändern sich mit.${dialogues}`;
}

/** @param {number} count tiles of an animation */
export const animationText = (count) =>
  count === 1 ? 'Ein Tile, ohne Animation' : `${numberText(count)} Tiles im Wechsel, alle 250 ms`;

/** @param {string[]} names „A“, „B“ und „C“ */
export function listText(names) {
  const quoted = names.map((name) => `„${name}“`);
  return quoted.length < 2 ? quoted.join('') : `${quoted.slice(0, -1).join(', ')} und ${quoted.at(-1)}`;
}

/** @param {{ name: string }[]} things */
export const namesText = (things) => listText(things.map(({ name }) => name));

const NONE = { Ziel: 'kein', Aussehen: 'kein', Eigenschaft: 'keine', Gegenstand: 'keinen', Geräusch: 'kein', Musik: 'keine' };
/** Blocks that lose something when another thing is deleted. @param {number} count @param {keyof typeof NONE} what */
export const blocksLossText = (count, what) =>
  `${count === 1 ? 'Ein Block hat' : `${numberText(count)} Blöcke haben`} danach ${NONE[what]} ${what} mehr.`;

/**
 * What gets empty when a tile or a whole tileset is deleted; an empty text if nothing does.
 * @param {{ isTile: boolean, worlds: { name: string }[], actors: { name: string }[], looks: number, things: { name: string }[], pictures: number, fields?: number, buttons?: number }} use looks: directions of the characters; things: objects and items; pictures: theirs and in blocks; fields: of the frame of the dialogues; buttons: of the game
 */
export function lossText({ isTile, worlds, actors, looks, things, pictures, fields = 0, buttons = 0 }) {
  const cells = `${isTile ? 'Das Tile liegt' : 'Seine Tiles liegen'} in ${namesText(worlds)}. Die Felder dort werden leer.`;
  const directions = `${isTile ? 'Das Tile gehört' : 'Seine Tiles gehören'} zu ${namesText(actors)}. ${
    looks === 1 ? 'Die Richtung dort wird' : 'Die Richtungen dort werden'} leer.`;
  const images = `${isTile ? 'Das Tile ist' : 'Seine Tiles sind'} Bild von ${namesText(things)}. ${
    pictures === 1 ? 'Das Bild dort wird' : 'Die Bilder dort werden'} leer.`;
  const frame = `${isTile ? 'Das Tile gehört' : 'Seine Tiles gehören'} zum Rahmen der Dialoge. ${
    fields === 1 ? 'Das Feld dort wird' : 'Die Felder dort werden'} leer.`;
  const keys = `${isTile ? 'Das Tile gehört' : 'Seine Tiles gehören'} zu den Tasten im Spiel. ${
    buttons === 1 ? 'Die Taste dort bekommt' : 'Die Tasten dort bekommen'} wieder das normale Aussehen.`;
  return [worlds.length ? cells : '', actors.length ? directions : '', things.length ? images : '', fields ? frame : '', buttons ? keys : ''].filter(Boolean).join(' ');
}

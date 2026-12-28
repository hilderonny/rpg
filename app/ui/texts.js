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

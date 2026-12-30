// Lists of things with an id. Every function returns a new list.

/** @template {{ id: string }} T @param {T[]} list @param {string} id @param {(entry: T) => T} change @returns {T[]} */
export const changeEntry = (list, id, change) => list.map((entry) => (entry.id === id ? change(entry) : entry));

/** @template {{ id: string }} T @param {T[]} list @param {string} id @param {number} gap 0 = before the first entry, 1 = behind it, … @returns {T[]} */
export function moveEntry(list, id, gap) {
  const from = list.findIndex((entry) => entry.id === id);
  if (from < 0) return list;
  const others = list.filter((entry) => entry.id !== id);
  others.splice(gap > from ? gap - 1 : gap, 0, list[from]);
  return others;
}

/** Like map, but the same list if no entry changes; null drops the entry. @template T @param {T[]} list @param {(entry: T) => T|null} change @returns {T[]} */
export function mapSame(list, change) {
  const next = list.map(change);
  return next.every((entry, index) => entry === list[index]) ? list : /** @type {T[]} */ (next.filter((entry) => entry !== null));
}

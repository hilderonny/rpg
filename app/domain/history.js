// Undo and redo as two lists of steps. What a step contains is up to the caller.

/** @template T @typedef {{ past: T[], future: T[] }} History  the newest step is last in both lists */

export const HISTORY_LIMIT = 100;

/** @returns {History<any>} */
export const createHistory = () => ({ past: [], future: [] });

/** Adds a step and forgets what could be redone. @template T @param {History<T>} history @param {T} step @returns {History<T>} */
export const addStep = ({ past }, step) => ({ past: [...past, step].slice(-HISTORY_LIMIT), future: [] });

/**
 * @template T
 * @param {History<T>} history
 * @returns {{ history: History<T>, step: T }|null} the step to take back; null if there is none
 */
export function undo({ past, future }) {
  const step = past.at(-1);
  return step === undefined ? null : { step, history: { past: past.slice(0, -1), future: [...future, step] } };
}

/**
 * @template T
 * @param {History<T>} history
 * @returns {{ history: History<T>, step: T }|null} the step to repeat; null if there is none
 */
export function redo({ past, future }) {
  const step = future.at(-1);
  return step === undefined ? null : { step, history: { past: [...past, step], future: future.slice(0, -1) } };
}

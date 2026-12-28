// Lets a page ask before the user leaves it with something unsaved.

/** @typedef {(hash: string|null) => boolean} LeaveGuard  gets the new address, null when the page closes; false: stay */

/** @type {LeaveGuard|null} */
let guard = null;

/** @param {LeaveGuard|null} next */
export const setLeaveGuard = (next) => (guard = next);

/** @param {string|null} hash */
export const mayLeave = (hash) => !guard || guard(hash);

addEventListener('beforeunload', (event) => {
  if (!mayLeave(null)) event.preventDefault();
});

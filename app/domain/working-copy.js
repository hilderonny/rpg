// The copy of a game that the editors work on (decision 0046). Games are compared by reference.
/** @typedef {import('./game.js').Game} Game */
/**
 * saved: as stored, undefined if it does not exist (any more). isOutdated: another window stored it after the
 * changes here had begun.
 * @typedef {{ saved: Game|undefined, game: Game|undefined, isOutdated: boolean }} WorkingCopy
 */

/** @param {Game|undefined} game @returns {WorkingCopy} */
export const openCopy = (game) => ({ saved: game, game, isOutdated: false });

/** @param {WorkingCopy} copy */
export const isChanged = ({ saved, game }) => game !== saved;

/** @param {WorkingCopy} copy @param {(game: Game) => Game} edit @returns {WorkingCopy} */
export const editCopy = (copy, edit) => (copy.game ? { ...copy, game: edit(copy.game) } : copy);

/** The game was stored from here; changes made meanwhile stay. @param {WorkingCopy} copy @param {Game} game @returns {WorkingCopy} */
export const markSaved = (copy, game) => ({ ...copy, saved: game, isOutdated: false });

/** The stored game was changed or deleted elsewhere. Own changes come first. @param {WorkingCopy} copy @param {Game|undefined} game @returns {WorkingCopy} */
export function receiveGame(copy, game) {
  if (game === copy.saved) return copy;
  return isChanged(copy) ? { ...copy, saved: game, isOutdated: true } : openCopy(game);
}

/** @param {WorkingCopy} copy @returns {WorkingCopy} */
export const discardChanges = ({ saved }) => openCopy(saved);

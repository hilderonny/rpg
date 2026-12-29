// Which direction the player wants, from keys and the cross on the screen.
/** @typedef {import('./movement.js').Direction} Direction */
/**
 * held: by source (a key, the cross), the latest last, because two keys can mean the same direction. tapped: pressed, but not walked yet; so even the shortest press moves one cell.
 * @typedef {{ held: { source: string, direction: Direction }[], tapped: Direction|null }} Controls
 */

/** @type {Controls} */
export const RELEASED = Object.freeze({ held: [], tapped: null });

/** @param {Controls} controls @param {string} source @param {Direction} direction @returns {Controls} */
export const press = (controls, source, direction) => ({
  held: [...release(controls, source).held, { source, direction }],
  tapped: direction,
});

/** @param {Controls} controls @param {string} source @returns {Controls} */
export const release = ({ held, tapped }, source) => ({ held: held.filter((entry) => entry.source !== source), tapped });

/** The press has had its effect. @param {Controls} controls @returns {Controls} */
export const settle = (controls) => (controls.tapped ? { ...controls, tapped: null } : controls);

/** The latest press counts. @param {Controls} controls @returns {Direction|null} */
export const wantedOf = ({ held, tapped }) => tapped ?? held.at(-1)?.direction ?? null;

/**
 * Direction of a point on the cross, seen from its middle.
 * @param {number} x
 * @param {number} y
 * @param {number} dead size of the middle that means no direction
 * @returns {Direction|null}
 */
export function directionAt(x, y, dead) {
  if (Math.max(Math.abs(x), Math.abs(y)) < dead) return null;
  if (Math.abs(x) > Math.abs(y)) return x < 0 ? 'left' : 'right';
  return y < 0 ? 'up' : 'down';
}

// Which part of a world is visible. A view is the upper left corner in pixels of the world and the zoom.

/** @typedef {{ x: number, y: number, zoom: number }} View */
/** @typedef {{ width: number, height: number }} Size */

/**
 * Stops at the edges of the world; a world smaller than the room is centred.
 * @param {View} view
 * @param {Size} room on the screen
 * @param {Size} size of the world in pixels
 * @returns {View}
 */
export function limitView({ x, y, zoom }, room, size) {
  const along = (at, visible, whole) => (visible >= whole ? (whole - visible) / 2 : Math.max(0, Math.min(whole - visible, at)));
  return { x: along(x, room.width / zoom, size.width), y: along(y, room.height / zoom, size.height), zoom };
}

/** The spot of the world under the point stays there. @param {View} view @param {{ x: number, y: number }} point on the screen @param {number} zoom @returns {View} */
export const zoomAt = (view, point, zoom) => ({
  x: view.x + point.x / view.zoom - point.x / zoom,
  y: view.y + point.y / view.zoom - point.y / zoom,
  zoom,
});

/** Whole-number zoom of the game; the shorter side of the screen decides. @param {Size} room in CSS pixels @param {number} cellHeight */
export const playZoom = ({ width, height }, cellHeight) =>
  Math.max(1, Math.floor(((Math.floor(Math.min(width, height) / 250) + 2) * 16) / cellHeight));

/**
 * View with the spot in the middle, limited to the world.
 * @param {{ x: number, y: number }} spot in pixels of the world
 * @param {number} zoom
 * @param {Size} room on the screen
 * @param {Size} size of the world in pixels
 * @param {number} [covered] upper part of the room that lies behind something; the world stays below it
 * @returns {View}
 */
export function followView(spot, zoom, { width, height }, size, covered = 0) {
  const free = { width, height: Math.max(1, height - covered) };
  const view = limitView({ x: spot.x - width / zoom / 2, y: spot.y - free.height / zoom / 2, zoom }, free, size);
  return { ...view, y: view.y - covered / zoom };
}

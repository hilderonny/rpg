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

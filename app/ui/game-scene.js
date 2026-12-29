// The picture of the running game: layers, figure, layers above. Also for the cards of the start screen.
import { lookIndexAt, lookOf, placeOnCell } from '../domain/actor.js';
import { driftAt } from '../domain/animation.js';
import { limitView } from '../domain/camera.js';
import { placeholder } from './pictures.js';
import { drawWorld, placeOnSheet, sheetOf } from './world-canvas.js';

/** @typedef {import('../domain/game.js').Game} Game */
/** @typedef {import('../domain/game.js').World} World */
/** @typedef {import('../domain/camera.js').View} View */

/** Around the world and behind empty cells. */
const DESK = '#262a52';
const SHADOW = '#10122a40';

/**
 * x, y: upper left corner of the anchor cell in pixels of the world. walked: milliseconds spent walking, null while standing.
 * @typedef {{ x: number, y: number, facing: import('../domain/game.js').Direction, walked: number|null }} Figure
 */
/** @typedef {{ cellWidth: number, cellHeight: number }} CellSize */

/** Shadow on the ground, below a footprint. @param {CanvasRenderingContext2D} context @param {number} left @param {number} bottom @param {number} width @param {number} unit canvas pixels per pixel */
function drawShadow(context, left, bottom, width, unit) {
  context.fillStyle = SHADOW;
  context.fillRect(left + 2 * unit, bottom - 2 * unit, (width - 4) * unit, 2 * unit);
}

/** For a player without pictures. The feet stand in the cell, the head may reach above it. @param {CanvasRenderingContext2D} context @param {CellSize} cell @param {View} view @param {Figure} figure */
function drawPlaceholder(context, { cellWidth, cellHeight }, { x, y, zoom }, figure) {
  const picture = placeholder[figure.facing];
  const size = Math.max(1, Math.floor(Math.min(cellWidth, cellHeight) / 16));
  const unit = size * zoom;
  const left = Math.round((figure.x + Math.floor((cellWidth - 16 * size) / 2) - x) * zoom);
  const bottom = Math.round((figure.y + cellHeight - y) * zoom);
  drawShadow(context, left, bottom, 16, unit);
  context.imageSmoothingEnabled = false;
  context.drawImage(
    picture, left + Math.ceil((16 - picture.width) / 2) * unit, bottom - (picture.height + 1) * unit,
    picture.width * unit, picture.height * unit,
  );
}

/**
 * A character with its shadow; its pixels are as large as those of the world.
 * @param {CanvasRenderingContext2D} context
 * @param {Pick<Game, 'tilesets'|'palette'>} game
 * @param {import('../domain/game.js').Actor|undefined} actor without one, or without any look, the placeholder is drawn
 * @param {CellSize} cell
 * @param {View} view
 * @param {Figure} figure
 */
export function drawActor(context, { tilesets, palette }, actor, cell, view, figure) {
  const look = actor && lookOf(actor, figure.facing);
  if (!look) {
    drawPlaceholder(context, cell, view, figure);
    return;
  }
  const tileset = /** @type {import('../domain/game.js').Tileset} */ (tilesets.find((entry) => entry.id === look.tilesetId));
  const { tileWidth, tileHeight, tiles } = tileset;
  const { canvas, indexes } = sheetOf(tileset, palette);
  const index = lookIndexAt(look, /** @type {number} */ (indexes.get(look.tileId)), tiles.length, figure.walked);
  const source = placeOnSheet(tileset, index);
  const { x, y, footprint } = placeOnCell(tileset, cell);
  const { zoom } = view;
  const left = Math.round((figure.x - view.x) * zoom);
  const top = Math.round((figure.y - view.y) * zoom);
  drawShadow(context, left + footprint.x * zoom, top + cell.cellHeight * zoom, footprint.width, zoom);
  context.imageSmoothingEnabled = false;
  context.drawImage(
    canvas, source.x, source.y, tileWidth, tileHeight, left + x * zoom, top + y * zoom, tileWidth * zoom, tileHeight * zoom,
  );
}

/**
 * @param {CanvasRenderingContext2D} context
 * @param {object} options
 * @param {Game} options.game
 * @param {World} options.world
 * @param {View} options.view zoom: canvas pixels per pixel of the world
 * @param {Figure} options.figure of the player
 * @param {number} options.time milliseconds of the game
 */
export function drawScene(context, { game, world, view, figure, time }) {
  const player = game.actors.find((actor) => actor.id === game.playerId);
  context.fillStyle = DESK;
  context.fillRect(0, 0, context.canvas.width, context.canvas.height);
  drawWorld(context, {
    world,
    tilesets: game.tilesets,
    palette: game.palette,
    view,
    scale: view.zoom,
    time,
    opacityOf: (layer) => layer.opacity / 100,
    shiftOf: (layer) => driftAt(layer, world, time),
    drawAfter: (layer) => layer.id === world.characterLayerId && drawActor(context, game, player, world, view, figure),
  });
}

/** Three rows around the start, in the shape of the covers. @param {HTMLCanvasElement} canvas @param {Game} game @param {{ world: World, x: number, y: number }} start */
export function drawCover(canvas, game, { world, x, y }) {
  const { cellWidth, cellHeight } = world;
  const height = 3 * cellHeight;
  const width = Math.round((height * 88) / 48);
  Object.assign(canvas, { width, height });
  const figure = { x: x * cellWidth, y: y * cellHeight, facing: /** @type {const} */ ('down'), walked: null };
  const view = limitView(
    { x: Math.round(figure.x + (cellWidth - width) / 2), y: figure.y + cellHeight - height, zoom: 1 },
    { width, height },
    { width: world.width * cellWidth, height: world.height * cellHeight },
  );
  drawScene(/** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d')), { game, world, view, figure, time: 0 });
}

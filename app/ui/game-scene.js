// The picture of the running game: layers, figure, layers above. Also for the cards of the start screen.
import { driftAt } from '../domain/animation.js';
import { limitView } from '../domain/camera.js';
import { hero } from './pictures.js';
import { drawWorld } from './world-canvas.js';

/** @typedef {import('../domain/game.js').Game} Game */
/** @typedef {import('../domain/game.js').World} World */
/** @typedef {import('../domain/camera.js').View} View */

/** Around the world and behind empty cells. */
const DESK = '#262a52';
const SHADOW = '#10122a40';

/**
 * Placeholder until M3. The feet stand in the cell, the head may reach above it.
 * @param {CanvasRenderingContext2D} context
 * @param {World} world
 * @param {View} view
 * @param {{ x: number, y: number, facing: import('../domain/movement.js').Direction }} figure upper left corner of its cell in pixels of the world
 */
function drawFigure(context, { cellWidth, cellHeight }, { x, y, zoom }, figure) {
  const size = Math.max(1, Math.floor(Math.min(cellWidth, cellHeight) / 16));
  const [width, height] = [hero.width * size, hero.height * size];
  const left = Math.round((figure.x + Math.ceil((cellWidth - width) / 2) - x) * zoom);
  const bottom = Math.round((figure.y + cellHeight - y) * zoom);
  const unit = size * zoom;
  context.fillStyle = SHADOW;
  context.fillRect(left + unit, bottom - 2 * unit, 11 * unit, 2 * unit);
  context.save();
  context.imageSmoothingEnabled = false;
  context.translate(left, bottom - unit - height * zoom);
  if (figure.facing === 'left') {
    context.translate(width * zoom, 0);
    context.scale(-1, 1);
  }
  context.drawImage(hero, 0, 0, width * zoom, height * zoom);
  context.restore();
}

/**
 * @param {CanvasRenderingContext2D} context
 * @param {object} options
 * @param {Game} options.game
 * @param {World} options.world
 * @param {View} options.view zoom: canvas pixels per pixel of the world
 * @param {Parameters<typeof drawFigure>[3]} options.figure
 * @param {number} options.time milliseconds of the game
 */
export function drawScene(context, { game, world, view, figure, time }) {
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
    drawAfter: (layer) => layer.id === world.characterLayerId && drawFigure(context, world, view, figure),
  });
}

/** Three rows around the start, in the shape of the covers. @param {HTMLCanvasElement} canvas @param {Game} game @param {{ world: World, x: number, y: number }} start */
export function drawCover(canvas, game, { world, x, y }) {
  const { cellWidth, cellHeight } = world;
  const height = 3 * cellHeight;
  const width = Math.round((height * 88) / 48);
  Object.assign(canvas, { width, height });
  const figure = { x: x * cellWidth, y: y * cellHeight, facing: /** @type {const} */ ('down') };
  const view = limitView(
    { x: Math.round(figure.x + (cellWidth - width) / 2), y: figure.y + cellHeight - height, zoom: 1 },
    { width, height },
    { width: world.width * cellWidth, height: world.height * cellHeight },
  );
  drawScene(/** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d')), { game, world, view, figure, time: 0 });
}

// The picture of the running game: layers, figure, layers above. Also for the cards of the start screen.
import { isInFront, lookIndexAt, lookOf, placeOnCell } from '../domain/actor.js';
import { driftAt, tileIndexAt, untilNextStep } from '../domain/animation.js';
import { limitView } from '../domain/camera.js';
import { placeOf } from '../domain/movement.js';
import { placeholder } from './pictures.js';
import { drawWorld, placeOnSheet, sheetOf } from './world-canvas.js';

/** @typedef {import('../domain/game.js').Game} Game */
/** @typedef {import('../domain/game.js').World} World */
/** @typedef {import('../domain/camera.js').View} View */

/** Around the world and behind empty cells. */
const DESK = '#262a52';

/**
 * x, y: upper left corner of the anchor cell in pixels of the world. walked: milliseconds spent walking, null while standing.
 * @typedef {{ x: number, y: number, facing: import('../domain/game.js').Direction, walked: number|null }} Figure
 */
/** @typedef {{ cellWidth: number, cellHeight: number }} CellSize */

/** An object on the map. x, y: its cell, with fractions while it moves. @typedef {{ x: number, y: number, picture: import('../domain/game.js').Cell|null }} Shown */
/** @typedef {Shown & { isWalkable: boolean }} ShownInGame */

/**
 * A tile that stands on a cell; it may be taller or wider. Its edges lie on whole canvas pixels.
 * @param {CanvasRenderingContext2D} context
 * @param {Pick<Game, 'tilesets'|'palette'>} game
 * @param {import('../domain/game.js').Cell} shown
 * @param {CellSize} cell
 * @param {View} view
 * @param {{ x: number, y: number }} corner of the cell in pixels of the world
 * @param {(start: number, length: number) => number} indexOf which tile, from the index of the first one and the length of the tileset
 */
function drawOnCell(context, { tilesets, palette }, shown, cell, view, corner, indexOf) {
  const tileset = /** @type {import('../domain/game.js').Tileset} */ (tilesets.find((entry) => entry.id === shown.tilesetId));
  const { tileWidth, tileHeight, tiles } = tileset;
  const { canvas, indexes } = sheetOf(tileset, palette);
  const source = placeOnSheet(tileset, indexOf(/** @type {number} */ (indexes.get(shown.tileId)), tiles.length));
  const { x, y } = placeOnCell(tileset, cell);
  const [left, top] = [corner.x + x - view.x, corner.y + y - view.y];
  const edge = (/** @type {number} */ value) => Math.round(value * view.zoom);
  context.imageSmoothingEnabled = false;
  context.drawImage(
    canvas, source.x, source.y, tileWidth, tileHeight,
    edge(left), edge(top), edge(left + tileWidth) - edge(left), edge(top + tileHeight) - edge(top),
  );
}

/**
 * Objects by row, the lower ones in front.
 * @param {CanvasRenderingContext2D} context
 * @param {Pick<Game, 'tilesets'|'palette'>} game
 * @param {CellSize} cell
 * @param {View} view zoom: canvas pixels per pixel of the world, for the editor also between whole numbers
 * @param {Shown[]} things
 * @param {number} time milliseconds
 * @returns {number} milliseconds until a visible one changes, as drawWorld
 */
export function drawThings(context, game, cell, view, things, time) {
  const whole = (/** @type {number} */ value) => Math.round(value * view.zoom) / view.zoom;
  const { width, height } = context.canvas;
  // A tile reaches at most 64 pixels beyond its cell
  const isNear = (/** @type {number} */ from, /** @type {number} */ length) => from > -128 && from < length / view.zoom + 128;
  let wait = Infinity;
  for (const { x, y, picture } of things.toSorted((a, b) => a.y - b.y)) {
    const corner = { x: whole(x * cell.cellWidth), y: whole(y * cell.cellHeight) };
    if (!picture || !isNear(corner.x - view.x, width) || !isNear(corner.y - view.y, height)) continue;
    drawOnCell(context, game, picture, cell, view, corner, (start, length) => tileIndexAt(picture, start, length, time));
    wait = Math.min(wait, untilNextStep(picture, time));
  }
  return wait;
}

/** For a player without pictures. The feet stand in the cell, the head may reach above it. @param {CanvasRenderingContext2D} context @param {CellSize} cell @param {View} view @param {Figure} figure */
function drawPlaceholder(context, { cellWidth, cellHeight }, { x, y, zoom }, figure) {
  const picture = placeholder[figure.facing];
  const size = Math.max(1, Math.floor(Math.min(cellWidth, cellHeight) / 16));
  const unit = size * zoom;
  const left = Math.round((figure.x + Math.floor((cellWidth - 16 * size) / 2) - x) * zoom);
  const bottom = Math.round((figure.y + cellHeight - y) * zoom);
  context.imageSmoothingEnabled = false;
  context.drawImage(
    picture, left + Math.ceil((16 - picture.width) / 2) * unit, bottom - (picture.height + 1) * unit,
    picture.width * unit, picture.height * unit,
  );
}

/**
 * A character; its pixels are as large as those of the world.
 * @param {CanvasRenderingContext2D} context
 * @param {Pick<Game, 'tilesets'|'palette'>} game
 * @param {import('../domain/game.js').Actor|undefined} actor without one, or without any look, the placeholder is drawn
 * @param {CellSize} cell
 * @param {View} view
 * @param {Figure} figure
 */
export function drawActor(context, game, actor, cell, view, figure) {
  const look = actor && lookOf(actor, figure.facing);
  if (look) drawOnCell(context, game, look, cell, view, figure, (start, length) => lookIndexAt(look, start, length, figure.walked));
  else drawPlaceholder(context, cell, view, figure);
}

/**
 * @param {CanvasRenderingContext2D} context
 * @param {object} options
 * @param {Game} options.game
 * @param {World} options.world
 * @param {View} options.view zoom: canvas pixels per pixel of the world
 * @param {Figure} options.figure of the player
 * @param {ShownInGame[]} options.things
 * @param {number} options.time milliseconds of the game
 */
export function drawScene(context, { game, world, view, figure, things, time }) {
  const actor = game.actors.find(({ id }) => id === game.playerId);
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
    drawAfter(layer) {
      if (layer.id !== world.characterLayerId) return;
      const player = { x: figure.x / world.cellWidth, y: figure.y / world.cellHeight };
      const isBehind = (/** @type {ShownInGame} */ thing) => !isInFront(thing, player);
      drawThings(context, game, world, view, things.filter(isBehind), time);
      drawActor(context, game, actor, world, view, figure);
      drawThings(context, game, world, view, things.filter((thing) => !isBehind(thing)), time);
    },
  });
}

/** Covers the picture while a portal is passed. @param {CanvasRenderingContext2D} context @param {number} darkness 0 to 1 */
export function darken(context, darkness) {
  if (!darkness) return;
  context.save();
  context.globalAlpha = darkness;
  context.fillStyle = DESK;
  context.fillRect(0, 0, context.canvas.width, context.canvas.height);
  context.restore();
}

/** Three rows around the player at this moment of the game, in the shape of the covers. @param {HTMLCanvasElement} canvas @param {Game} game @param {import('../domain/play.js').Play} play */
export function drawCover(canvas, game, { worldId, mover, worlds }) {
  const world = /** @type {World} */ (game.worlds.find(({ id }) => id === worldId));
  const { cellWidth, cellHeight } = world;
  const height = 3 * cellHeight;
  const width = Math.round((height * 88) / 48);
  Object.assign(canvas, { width, height });
  const { x, y } = placeOf(mover, 0);
  const figure = { x: Math.round(x * cellWidth), y: Math.round(y * cellHeight), facing: mover.facing, walked: null };
  const view = limitView(
    { x: Math.round(figure.x + (cellWidth - width) / 2), y: figure.y + cellHeight - height, zoom: 1 },
    { width, height },
    { width: world.width * cellWidth, height: world.height * cellHeight },
  );
  const things = Object.values(worlds[worldId]).map((thing) => ({ ...placeOf(thing, 0), picture: thing.picture, isWalkable: thing.isWalkable }));
  drawScene(/** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d')), { game, world, view, figure, things, time: 0 });
}

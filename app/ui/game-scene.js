// The picture of the running game: layers, figure, layers above. Also for the cards of the start screen.
import { inDrawingOrder, lookIndexAt, lookOf, movesStanding, placeOnCell } from '../domain/actor.js';
import { driftAt, tileIndexAt, untilNextStep } from '../domain/animation.js';
import { followView, limitView, playZoom } from '../domain/camera.js';
import { isJumping, placeOf } from '../domain/movement.js';
import { beginPlay, isFigure, templateOfPlaced } from '../domain/play.js';
import { startOf } from '../domain/start.js';
import { createStage, placeholder } from './pictures.js';
import { drawWorld, placeOnSheet, sheetOf } from './world-canvas.js';

/** @typedef {import('../domain/game.js').Game} Game */
/** @typedef {import('../domain/game.js').World} World */
/** @typedef {import('../domain/camera.js').View} View */

/** Around the world and behind empty cells. */
const DESK = '#262a52';

/**
 * x, y: upper left corner of the anchor cell in pixels of the world. look: id, see lookOf. walked: see lookIndexAt, null while standing without animation.
 * @typedef {{ x: number, y: number, facing: import('../domain/game.js').Direction, look: string|null|undefined, walked: number|null }} Figure
 */
/** @typedef {{ cellWidth: number, cellHeight: number }} CellSize */
/**
 * An object or a character on the map. x, y: its cell, with fractions while it moves. facing: only of characters; actor: undefined for a
 * player without one; look, walked: as in Figure. isJumping: in front of everything.
 * @typedef {{ x: number, y: number, isWalkable: boolean, picture: import('../domain/game.js').Cell|null, facing?: import('../domain/game.js').Direction, actor?: import('../domain/game.js').Actor, look?: string|null, walked?: number|null, isJumping: boolean }} Shown
 */

/** Opacity of invisible characters in the editors. */
const GHOST = 0.4;

/** Everything of a world that is placed, to be drawn. @param {import('../domain/template.js').Templates} game @param {World} world @param {Record<string, import('../domain/play.js').ThingState>} states @param {number} [rest] see placeOf @returns {Shown[]} */
export const shownOf = (game, world, states, rest = 0) =>
  Object.entries(states).map(([id, state]) => {
    const { picture, isWalkable, facing, look, motion, walked } = state;
    const shown = { ...placeOf(state, rest), isJumping: isJumping(state), picture, isWalkable };
    if (!isFigure(state)) return shown;
    const actor = /** @type {any} */ (templateOfPlaced(game, world, id));
    return { ...shown, facing, look, actor, walked: motion || movesStanding(/** @type {any} */ (actor), look) ? walked : null };
  });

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
 * Objects and characters, see inDrawingOrder.
 * @param {CanvasRenderingContext2D} context
 * @param {Pick<Game, 'tilesets'|'palette'>} game
 * @param {CellSize} cell
 * @param {View} view zoom: canvas pixels per pixel of the world, for the editor also between whole numbers
 * @param {Shown[]} things the player last
 * @param {number} time milliseconds
 * @returns {number} milliseconds until a visible one changes, as drawWorld
 */
export function drawThings(context, game, cell, view, things, time) {
  const whole = (/** @type {number} */ value) => Math.round(value * view.zoom) / view.zoom;
  const { width, height } = context.canvas;
  // A tile reaches at most 64 pixels beyond its cell
  const isNear = (/** @type {number} */ from, /** @type {number} */ length) => from > -128 && from < length / view.zoom + 128;
  const near = things.filter(({ x, y }) => isNear(x * cell.cellWidth - view.x, width) && isNear(y * cell.cellHeight - view.y, height));
  const figures = near.filter(({ facing }) => facing !== undefined);
  let wait = Infinity;
  for (const { x, y, picture, facing, actor, look, walked = null, isWalkable } of inDrawingOrder(near.filter((entry) => entry.facing === undefined), figures)) {
    const corner = { x: whole(x * cell.cellWidth), y: whole(y * cell.cellHeight) };
    if (facing) {
      const opacity = context.globalAlpha;
      if (isWalkable) context.globalAlpha = opacity * GHOST;
      drawActor(context, game, actor, cell, view, { ...corner, facing, look, walked });
      context.globalAlpha = opacity;
    }
    if (!picture) continue;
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
  const shown = actor && lookOf(actor, figure.look, figure.facing);
  if (shown) drawOnCell(context, game, shown, cell, view, figure, (start, length) => lookIndexAt(shown, start, length, figure.walked));
  else drawPlaceholder(context, cell, view, figure);
}

/**
 * @param {CanvasRenderingContext2D} context
 * @param {object} options
 * @param {Game} options.game
 * @param {World} options.world
 * @param {View} options.view zoom: canvas pixels per pixel of the world
 * @param {Figure & { isJumping: boolean }} options.figure of the player
 * @param {Shown[]} options.things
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
      const { facing, look, walked } = figure;
      const player = { x: figure.x / world.cellWidth, y: figure.y / world.cellHeight, isWalkable: false, picture: null, facing, look, walked, isJumping: figure.isJumping, actor };
      const visible = things.filter((entry) => entry.facing === undefined || !entry.isWalkable);
      drawThings(context, game, world, view, [...visible, player], time);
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
export function drawCover(canvas, game, { worldId, mover, look, worlds }) {
  const world = /** @type {World} */ (game.worlds.find(({ id }) => id === worldId));
  const { cellWidth, cellHeight } = world;
  const height = 3 * cellHeight;
  const width = Math.round((height * 88) / 48);
  Object.assign(canvas, { width, height });
  const figure = standingFigure(world, mover, look);
  const view = limitView(
    { x: Math.round(figure.x + (cellWidth - width) / 2), y: figure.y + cellHeight - height, zoom: 1 },
    { width, height },
    { width: world.width * cellWidth, height: world.height * cellHeight },
  );
  drawStill(canvas, game, world, worlds[worldId], view, figure);
}

/** @param {CellSize} cell @param {import('../domain/movement.js').Mover} mover @param {string|null} look @returns {Figure & { isJumping: boolean }} */
function standingFigure({ cellWidth, cellHeight }, mover, look) {
  const { x, y } = placeOf(mover, 0);
  return { x: Math.round(x * cellWidth), y: Math.round(y * cellHeight), facing: mover.facing, look, walked: null, isJumping: isJumping(mover) };
}

/** Everybody stands still in a picture. @param {HTMLCanvasElement} canvas @param {Game} game @param {World} world @param {Parameters<typeof shownOf>[2]} states @param {View} view @param {Figure & { isJumping: boolean }} figure */
function drawStill(canvas, game, world, states, view, figure) {
  const things = shownOf(game, world, states).map((entry) => ({ ...entry, walked: null }));
  drawScene(/** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d')), { game, world, view, figure, things, time: 0 });
}

/** Drawn once, when it is needed. @type {HTMLCanvasElement|undefined} */
let meadow;

/** The first world as the game shows it at the beginning; without a world a meadow. @param {HTMLCanvasElement} canvas @param {Game} game @param {import('../domain/camera.js').Size} size on the screen */
export function drawPreview(canvas, game, size) {
  const ratio = devicePixelRatio;
  const room = { width: Math.round(size.width * ratio), height: Math.round(size.height * ratio) };
  Object.assign(canvas, room);
  const [world] = game.worlds;
  const zoom = Math.max(1, Math.round(playZoom(size, world?.cellHeight ?? 16) * ratio));
  if (!world) {
    meadow ??= createStage();
    const context = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
    context.imageSmoothingEnabled = false;
    const [width, height] = [meadow.width * zoom, meadow.height * zoom];
    context.drawImage(meadow, Math.round((room.width - width) / 2), Math.round((room.height - height) / 2), width, height);
    return;
  }
  const start = game.start?.worldId === world.id ? game.start : null;
  const { mover, look, worlds } = beginPlay(game, /** @type {any} */ (startOf({ ...game, start }, world.id)));
  const figure = standingFigure(world, mover, look);
  const middle = { x: figure.x + world.cellWidth / 2, y: figure.y + world.cellHeight / 2 };
  const view = followView(middle, zoom, room, { width: world.width * world.cellWidth, height: world.height * world.cellHeight });
  drawStill(canvas, game, world, worlds[world.id], view, figure);
}

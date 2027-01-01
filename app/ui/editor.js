// State of the tileset editor and everything that changes it. Mechanisms: docs/architecture/editor.md
import { computed, inject, reactive, ref, shallowRef, watch } from '../vendor/vue.esm-browser.prod.js';
import { actorsWithChangedAnimation, actorsWithTile, countLooks } from '../domain/actor.js';
import { buttonsWithTile, framesWithTile } from '../domain/design.js';
import { MAX_COUNT, USAGES } from '../domain/game.js';
import { clear, clipRect, copy, mirror, paste, rotate, samePixels } from '../domain/paint.js';
import {
  addTile, addTileset, createTileset, duplicateTile, moveTile, paintTile, removeTile, removeTileset, renameTileset,
  setColor, tileImage,
} from '../domain/tileset.js';
import { picturesWithTile, thingsWithChangedAnimation } from '../domain/thing.js';
import { worldsWithChangedAnimation, worldsWithTile } from '../domain/world.js';
import { newId } from './store.js';
import { itemsWithTile } from '../domain/item.js';
import { lossText, namesText } from './texts.js';

/** @typedef {import('../domain/paint.js').Image} Image */
/** @typedef {import('../domain/paint.js').Rect} Rect */
/** @typedef {import('../domain/game.js').Game} Game */
/** @typedef {'pen'|'fill'|'line'|'rectangle'|'picker'|'select'} Tool */
/**
 * A selection. After moving or pasting it floats: `piece` lies on `base` until the image changes otherwise.
 * @typedef {Rect & { piece?: Image, base?: Image, result?: Uint8Array }} Selection
 */
/** @typedef {{ title: string, lines: string[], action: string, go: () => void }} Question */
/** @typedef {ReturnType<typeof createEditor>} Editor */

export const EDITOR = Symbol('editor');
/** @returns {Editor} */
export const useEditor = () => /** @type {Editor} */ (inject(EDITOR));

const FIRST_SLOT = 29; // a friendly orange in the default palette

/** @param {import('./workspace.js').Workspace} workspace */
export function createEditor(workspace) {
  const { change } = workspace;
  const game = computed(() => /** @type {Game} */ (workspace.game));
  const tilesets = computed(() => game.value?.tilesets ?? []);

  const tilesetId = ref('');
  const tileId = ref('');
  /** @type {import('vue').Ref<Tool>} */
  const tool = ref('pen');
  const slot = ref(FIRST_SLOT);
  /** Palette while a colour is being changed. @type {import('vue').ShallowRef<string[]|null>} */
  const trialPalette = shallowRef(null);
  /** @type {import('vue').ShallowRef<Selection|null>} */
  const selection = shallowRef(null);
  /** @type {import('vue').ShallowRef<{ piece: Image, x: number, y: number }|null>} */
  const clipboard = shallowRef(null);
  /** A stroke is being drawn; shortcuts wait. */
  const drawing = ref(false);
  const animation = ref({ startId: '', count: 1 });
  /** Asked before a change that worlds, characters or objects would show. @type {import('vue').ShallowRef<Question|null>} */
  const question = shallowRef(null);

  const palette = computed(() => trialPalette.value ?? game.value.palette);
  /** The chosen one, else the first in the list. */
  const tileset = computed(
    () =>
      tilesets.value.find((entry) => entry.id === tilesetId.value) ??
      USAGES.flatMap((usage) => tilesets.value.filter((entry) => entry.usage === usage))[0],
  );
  const tileIndex = computed(() =>
    Math.max(0, tileset.value.tiles.findIndex((entry) => entry.id === tileId.value)),
  );
  const tile = computed(() => tileset.value?.tiles[tileIndex.value]);
  /** The tile on the painting area. @type {import('vue').ComputedRef<Image|null>} */
  const image = computed(() => (tile.value ? tileImage(tile.value, tileset.value) : null));
  watch(() => tile.value?.id, () => (selection.value = null), { flush: 'sync' });

  /** Indexes of the tiles in the previewed animation; it always contains the chosen tile. */
  const animated = computed(() => {
    const { tiles } = tileset.value;
    const start = tiles.findIndex((entry) => entry.id === animation.value.startId);
    const count = Math.min(animation.value.count, tiles.length - start);
    return start >= 0 && tileIndex.value >= start && tileIndex.value < start + count
      ? { start, count }
      : { start: tileIndex.value, count: 1 };
  });
  const maxAnimation = computed(() => Math.min(MAX_COUNT, tileset.value.tiles.length - animated.value.start));

  // Painting

  /** @param {Uint8Array} pixels */
  function setPixels(pixels) {
    if (!image.value || samePixels(pixels, image.value.pixels)) return;
    change((now) => paintTile(now, tileset.value.id, tile.value.id, pixels));
  }

  /** @returns {Selection|null} the selection floating above the image */
  function lift() {
    const area = selection.value;
    if (!area || !image.value) return null;
    if (area.piece && area.result === image.value.pixels) return area;
    const rect = clipRect(image.value, area);
    return rect && { ...rect, piece: copy(image.value, rect), base: clear(image.value, rect) };
  }

  /** @param {Selection} area with piece and base */
  function drop(area) {
    setPixels(paste(area.base, area.piece, area).pixels);
    selection.value = { ...area, result: image.value?.pixels };
  }

  function clearSelection() {
    const area = lift();
    if (!area) return;
    setPixels(area.base.pixels);
    selection.value = null;
  }

  /** The selection to copy or turn: of a pasted image larger than the tile only the part on it. @returns {Selection|null} */
  function shownPart() {
    const area = lift();
    if (!area || (area.width <= image.value.width && area.height <= image.value.height)) return area;
    const rect = clipRect(image.value, area);
    return rect && { ...rect, piece: copy(area.piece, { ...rect, x: rect.x - area.x, y: rect.y - area.y }), base: area.base };
  }

  /** @returns {boolean} something was selected */
  function copySelection() {
    const area = shownPart();
    if (area) clipboard.value = { piece: area.piece, x: area.x, y: area.y };
    return Boolean(area);
  }

  function pasteClipboard() {
    if (!clipboard.value || !image.value) return;
    const { piece, x, y } = clipboard.value;
    const { width, height } = image.value;
    pastePiece(piece, Math.max(0, Math.min(x, width - piece.width)), Math.max(0, Math.min(y, height - piece.height)));
  }

  /** Lets a piece float above the tile; it may be larger. @param {Image} piece @param {number} [x] @param {number} [y] */
  function pastePiece(piece, x = 0, y = 0) {
    if (!image.value) return;
    tool.value = 'select';
    drop({ x, y, width: piece.width, height: piece.height, piece, base: image.value });
  }

  /** Acts on the selection, else on the whole image. @param {(image: Image) => Image} turn */
  function transform(turn) {
    const area = shownPart();
    if (area) drop({ ...area, piece: turn(area.piece) });
    else if (image.value) setPixels(turn(image.value).pixels);
  }
  const canRotate = computed(() => {
    const area = selection.value ? shownPart() : image.value;
    return Boolean(area && area.width === area.height);
  });

  /** @param {Tool} next */
  function chooseTool(next) {
    if (next !== 'select') selection.value = null;
    tool.value = next;
  }

  // Tiles

  /**
   * Asks first if worlds, characters or objects use what the change removes, or show an animation that it alters.
   * @param {{ title: string, action: string, used?: string }} texts used: what gets lost, see lossOf
   * @param {(game: Game) => Game} edit
   */
  function changeCarefully({ title, action, used = '' }, edit, then = () => {}) {
    const after = edit(game.value);
    const inWorlds = worldsWithChangedAnimation(game.value, after, tileset.value.id);
    const ofActors = actorsWithChangedAnimation(game.value, after, tileset.value.id);
    const ofThings = thingsWithChangedAnimation(game.value, after, tileset.value.id);
    const lines = [
      used,
      inWorlds.length ? `Eine Animation in ${namesText(inWorlds)} zeigt danach andere Tiles.` : '',
      ofActors.length ? `Eine Animation von ${namesText(ofActors)} zeigt danach andere Tiles.` : '',
      ofThings.length ? `Eine Animation von ${namesText(ofThings)} zeigt danach andere Tiles.` : '',
    ].filter(Boolean);
    const go = () => {
      question.value = null;
      change(edit);
      then();
    };
    if (lines.length) question.value = { title, lines, action, go };
    else go();
  }
  /** What gets empty without a tile, or without the whole tileset; an empty text if nothing does. @param {string} setId @param {string} [id] */
  function lossOf(setId, id) {
    const { owners, count } = picturesWithTile(game.value, setId, id);
    const items = itemsWithTile(game.value, setId, id);
    return lossText({
      isTile: id !== undefined,
      worlds: worldsWithTile(game.value.worlds, setId, id),
      actors: actorsWithTile(game.value.actors, setId, id),
      looks: countLooks(game.value.actors, setId, id),
      things: [...owners, ...items],
      pictures: count + items.length,
      fields: framesWithTile(game.value, setId, id),
      buttons: buttonsWithTile(game.value, setId, id),
    });
  }

  function appendTile() {
    const id = newId();
    change((now) => addTile(now, tileset.value.id, id));
    tileId.value = id;
  }

  function copyTile() {
    const id = newId();
    const [setId, original] = [tileset.value.id, tile.value.id];
    changeCarefully(
      { title: 'Tile duplizieren?', action: 'Duplizieren' },
      (now) => duplicateTile(now, setId, original, id),
      () => (tileId.value = id),
    );
  }

  function deleteTile() {
    const { id: setId, tiles } = tileset.value;
    const { id } = tile.value;
    const next = tiles[tileIndex.value + 1] ?? tiles[tileIndex.value - 1];
    changeCarefully(
      {
        title: 'Tile löschen?',
        action: 'Löschen',
        used: lossOf(setId, id),
      },
      (now) => removeTile(now, setId, id),
      () => (tileId.value = next.id),
    );
  }

  /** @param {string} id @param {number} gap see moveEntry */
  function sortTile(id, gap) {
    const { id: setId, tiles } = tileset.value;
    const from = tiles.findIndex((entry) => entry.id === id);
    if (from < 0 || gap === from || gap === from + 1) return;
    changeCarefully({ title: 'Tile verschieben?', action: 'Verschieben' }, (now) => moveTile(now, setId, id, gap));
  }

  /** @param {number} count */
  const animate = (count) => {
    animation.value = { startId: tileset.value.tiles[animated.value.start].id, count };
  };

  // Tilesets

  /** @param {string} id */
  function chooseTileset(id) {
    tilesetId.value = id;
    tileId.value = '';
  }

  /** @param {Parameters<typeof createTileset>[0]} fields */
  function newTileset(fields) {
    const created = createTileset(fields, newId);
    change((now) => addTileset(now, created));
    chooseTileset(created.id);
  }

  return reactive({
    game, tilesets, palette, tileset, tile, tileIndex, image, tool, slot, selection, clipboard, drawing, trialPalette,
    question, animated, maxAnimation, canRotate,
    setPixels, lift, drop, clearSelection, copySelection, pasteClipboard, pastePiece, chooseTool,
    mirror: () => transform(mirror),
    rotate: () => transform(rotate),
    chooseTile: (id) => (tileId.value = id),
    appendTile, copyTile, deleteTile, sortTile, animate, chooseTileset, newTileset,
    lossOf,
    deleteTileset: (id) => change((now) => removeTileset(now, id)),
    renameTileset: (id, name) => change((now) => renameTileset(now, id, name)),
    changeColor: (color) => change((now) => setColor(now, slot.value, color)),
  });
}

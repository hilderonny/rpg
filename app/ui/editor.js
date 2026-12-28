// State of the tileset editor and everything that changes it. Mechanisms: docs/architecture/editor.md
import { computed, inject, onScopeDispose, reactive, ref, shallowRef, watch } from '../vendor/vue.esm-browser.prod.js';
import { USAGES, cleanName } from '../domain/game.js';
import { addStep, createHistory, redo, undo } from '../domain/history.js';
import {
  clear, clipRect, copy, createImage, isEmpty, mirror, paste, rotate, samePixels,
} from '../domain/paint.js';
import {
  addTile, addTileset, createTileset, cutMotif, duplicateTile, joinStamp, moveTile, paintTile, partOf, removeStamp,
  removeTile, removeTileset, renameStamp, renameTileset, replacePart, saveStamp, setColor, stampsOf, tileImage,
} from '../domain/tileset.js';
import { setLeaveGuard } from './leaving.js';
import { changeGame, findGame, newId } from './store.js';

/** @typedef {import('../domain/paint.js').Image} Image */
/** @typedef {import('../domain/paint.js').Rect} Rect */
/** @typedef {import('../domain/game.js').Game} Game */
/** @typedef {'pen'|'fill'|'line'|'rectangle'|'picker'|'select'} Tool */
/**
 * A large motif. It has unsaved changes while `pixels` is not `base`.
 * @typedef {{ stampId: string|null, width: number, height: number, pixels: Uint8Array, base: Uint8Array }} Motif  size in tiles
 */
/**
 * A selection. After moving or pasting it floats: `piece` lies on `base` until the image changes otherwise.
 * @typedef {Rect & { piece?: Image, base?: Image, result?: Uint8Array }} Selection
 */
/** @typedef {{ tileId: string|undefined, motif: Motif|null }} View */
/** @typedef {{ part: import('../domain/tileset.js').Part, view: View }} Moment */
/** @typedef {{ before: Moment, after: Moment }} Step */
/** @typedef {ReturnType<typeof createEditor>} Editor */

export const EDITOR = Symbol('editor');
/** @returns {Editor} */
export const useEditor = () => /** @type {Editor} */ (inject(EDITOR));

export const MAX_ANIMATION = 16;
const FIRST_SLOT = 29; // a friendly orange in the default palette
const FIRST_MOTIF = { width: 3, height: 4 };

/** @param {string} gameId */
export function createEditor(gameId) {
  const game = computed(() => /** @type {Game} */ (findGame(gameId)?.game));
  /** The last state written here; another one comes from outside. */
  let own = game.value;

  const tilesetId = ref('');
  const tileId = ref('');
  /** @type {import('vue').Ref<Tool>} */
  const tool = ref('pen');
  const slot = ref(FIRST_SLOT);
  /** Palette while a colour is being changed. @type {import('vue').ShallowRef<string[]|null>} */
  const trialPalette = shallowRef(null);
  /** @type {import('vue').ShallowRef<Motif|null>} */
  const motif = shallowRef(null);
  const motifName = ref('');
  /** @type {import('vue').ShallowRef<Selection|null>} */
  const selection = shallowRef(null);
  /** @type {import('vue').ShallowRef<{ piece: Image, x: number, y: number }|null>} */
  const clipboard = shallowRef(null);
  /** A stroke is being drawn; shortcuts wait. */
  const drawing = ref(false);
  const animation = ref({ startId: '', count: 1 });
  /** What to do after the question about an unsaved motif. @type {import('vue').ShallowRef<(() => void)|null>} */
  const pending = shallowRef(null);
  /** By tileset. @type {import('vue').ShallowRef<Record<string, import('../domain/history.js').History<Step>>>} */
  const histories = shallowRef({});

  const palette = computed(() => trialPalette.value ?? game.value.palette);
  const tileset = computed(() => {
    const tilesets = game.value?.tilesets ?? [];
    return (
      tilesets.find((entry) => entry.id === tilesetId.value) ??
      USAGES.flatMap((usage) => tilesets.filter((entry) => entry.usage === usage))[0]
    );
  });
  /** Leaves the choice to `tileset` and `tile`: the first ones. */
  function chooseFirst() {
    tilesetId.value = '';
    tilesetId.value = tileset.value?.id ?? '';
    tileId.value = '';
  }
  const tileIndex = computed(() =>
    Math.max(0, tileset.value.tiles.findIndex((entry) => entry.id === tileId.value)),
  );
  const tile = computed(() => tileset.value?.tiles[tileIndex.value]);
  const stamps = computed(() => (tileset.value ? stampsOf(game.value, tileset.value.id) : []));

  /** The motif or tile on the painting area. @type {import('vue').ComputedRef<Image|null>} */
  const image = computed(() => {
    if (motif.value) return motifImage(motif.value);
    return tile.value ? tileImage(tile.value, tileset.value) : null;
  });
  /** @param {Motif} motif @returns {Image} */
  const motifImage = ({ width, height, pixels }) => ({
    width: width * tileset.value.tileWidth,
    height: height * tileset.value.tileHeight,
    pixels,
  });

  const openStampEntry = computed(() => stamps.value.find((stamp) => stamp.id === motif.value?.stampId));
  const unsavedMotif = computed(() => {
    if (!motif.value) return false;
    if (!openStampEntry.value) return !isEmpty(motif.value);
    const name = cleanName(motifName.value);
    return motif.value.pixels !== motif.value.base || (name !== '' && name !== openStampEntry.value.name);
  });
  /** Tiles the motif would give. */
  const motifParts = computed(() => (motif.value ? cutMotif(motifImage(motif.value), tileset.value).length : 0));

  /** Indexes of the tiles in the previewed animation; it always contains the chosen tile. */
  const animated = computed(() => {
    const { tiles } = tileset.value;
    const start = tiles.findIndex((entry) => entry.id === animation.value.startId);
    const count = Math.min(animation.value.count, tiles.length - start);
    return start >= 0 && tileIndex.value >= start && tileIndex.value < start + count
      ? { start, count }
      : { start: tileIndex.value, count: 1 };
  });
  const maxAnimation = computed(() => Math.min(MAX_ANIMATION, tileset.value.tiles.length - animated.value.start));

  // Changing and undoing

  /** @param {Game} next */
  function write(next) {
    own = next;
    changeGame(gameId, () => next);
  }
  // Undo would mix up its steps with changes of another window.
  watch(
    game,
    (now) => {
      if (now === own) return;
      own = now;
      histories.value = {};
      if (!now?.tilesets.some((entry) => entry.id === tilesetId.value)) {
        motif.value = null;
        chooseFirst();
      }
    },
    { flush: 'sync' },
  );

  /** @returns {Moment} */
  const moment = () => ({
    part: partOf(game.value, tileset.value.id),
    view: { tileId: tile.value?.id, motif: motif.value },
  });

  /** @param {View} view */
  function show(view) {
    if (view.motif?.stampId && view.motif.stampId !== motif.value?.stampId) nameMotif(view.motif.stampId);
    if (view.motif !== motif.value) motif.value = view.motif;
    tileId.value = view.tileId ?? '';
  }

  /**
   * One step that can be undone.
   * @param {(game: Game) => Game} edit
   * @param {Partial<View>} [view] what is open afterwards
   */
  function change(edit, view = {}) {
    const { id } = tileset.value;
    const before = moment();
    const next = edit(game.value);
    if (next !== game.value) write(next);
    show({ ...before.view, ...view });
    histories.value = {
      ...histories.value,
      [id]: addStep(histories.value[id] ?? createHistory(), { before, after: moment() }),
    };
  }

  const history = computed(() => histories.value[tileset.value?.id] ?? createHistory());

  /** @param {typeof undo} direction */
  function travel(direction) {
    const result = direction(history.value);
    if (!result) return;
    const { id } = tileset.value;
    const { before, after } = result.step;
    const [from, to] = direction === undo ? [after, before] : [before, after];
    histories.value = { ...histories.value, [id]: result.history };
    write(replacePart(game.value, id, from.part, to.part));
    selection.value = null;
    show(to.view);
    const nameIn = ({ stamps }) => stamps.find((stamp) => stamp.id === motif.value?.stampId)?.name;
    if (nameIn(to.part) && nameIn(from.part) !== nameIn(to.part)) nameMotif(motif.value.stampId);
  }

  // Painting

  /** @param {Uint8Array} pixels */
  function setPixels(pixels) {
    if (!image.value || samePixels(pixels, image.value.pixels)) return;
    if (motif.value) change((now) => now, { motif: { ...motif.value, pixels } });
    else change((now) => paintTile(now, tileset.value.id, tile.value.id, pixels));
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

  /** @returns {boolean} something was selected */
  function copySelection() {
    const area = lift();
    if (area) clipboard.value = { piece: area.piece, x: area.x, y: area.y };
    return Boolean(area);
  }

  function pasteClipboard() {
    if (!clipboard.value || !image.value) return;
    const { piece, x, y } = clipboard.value;
    const { width, height } = image.value;
    tool.value = 'select';
    drop({
      x: Math.max(0, Math.min(x, width - piece.width)),
      y: Math.max(0, Math.min(y, height - piece.height)),
      width: piece.width,
      height: piece.height,
      piece,
      base: image.value,
    });
  }

  /** Acts on the selection, else on the whole image. @param {(image: Image) => Image} turn */
  function transform(turn) {
    const area = lift();
    if (area) drop({ ...area, piece: turn(area.piece) });
    else if (image.value) setPixels(turn(image.value).pixels);
  }
  const canRotate = computed(() => {
    const area = selection.value ? lift() : image.value;
    return Boolean(area && area.width === area.height);
  });

  /** @param {Tool} next */
  function chooseTool(next) {
    if (next !== 'select') selection.value = null;
    tool.value = next;
  }

  // Tiles

  /** Runs the action, after a question if the motif has unsaved changes. @param {() => void} action */
  function leaveMotif(action) {
    const leave = () => {
      if (motif.value && motif.value.pixels !== motif.value.base) change((now) => now, { motif: null });
      motif.value = null;
      selection.value = null;
      action();
    };
    if (unsavedMotif.value) pending.value = leave;
    else leave();
  }

  /** @param {string} id */
  const chooseTile = (id) =>
    leaveMotif(() => {
      tileId.value = id;
    });

  const appendTile = () =>
    leaveMotif(() => {
      const id = newId();
      change((now) => addTile(now, tileset.value.id, id), { tileId: id });
    });

  function copyTile() {
    const id = newId();
    selection.value = null;
    change((now) => duplicateTile(now, tileset.value.id, tile.value.id, id), { tileId: id });
  }

  function deleteTile() {
    const { tiles } = tileset.value;
    const next = tiles[tileIndex.value + 1] ?? tiles[tileIndex.value - 1];
    selection.value = null;
    change((now) => removeTile(now, tileset.value.id, tile.value.id), { tileId: next?.id });
  }

  /** @param {string} id @param {number} gap see moveTile */
  function sortTile(id, gap) {
    const from = tileset.value.tiles.findIndex((entry) => entry.id === id);
    if (from >= 0 && gap !== from && gap !== from + 1) change((now) => moveTile(now, tileset.value.id, id, gap));
  }

  /** @param {number} count */
  const animate = (count) => {
    animation.value = { startId: tileset.value.tiles[animated.value.start].id, count };
  };

  // Tilesets

  /** @param {string} id */
  const chooseTileset = (id) =>
    leaveMotif(() => {
      tilesetId.value = id;
      tileId.value = '';
    });

  /** @param {Parameters<typeof createTileset>[0]} fields */
  function newTileset(fields) {
    const created = createTileset(fields, newId);
    leaveMotif(() => {
      write(addTileset(game.value, created));
      tilesetId.value = created.id;
      tileId.value = '';
    });
  }

  /** @param {string} id */
  function deleteTileset(id) {
    const isOpen = id === tileset.value.id;
    if (isOpen) {
      motif.value = null;
      selection.value = null;
    }
    write(removeTileset(game.value, id));
    if (isOpen) chooseFirst();
    const { [id]: gone, ...others } = histories.value;
    histories.value = others;
  }

  // Large motifs

  /** @param {string|null} stampId */
  function nameMotif(stampId) {
    motifName.value = game.value.stamps.find((stamp) => stamp.id === stampId)?.name ?? '';
  }

  const newMotif = () =>
    leaveMotif(() => {
      const { width, height } = FIRST_MOTIF;
      const { pixels } = createImage(width * tileset.value.tileWidth, height * tileset.value.tileHeight);
      motif.value = { stampId: null, width, height, pixels, base: pixels };
      nameMotif(null);
    });

  /** @param {string} id */
  const openStamp = (id) =>
    leaveMotif(() => {
      const stamp = stamps.value.find((entry) => entry.id === id);
      if (!stamp) return;
      const { pixels } = joinStamp(stamp, tileset.value);
      motif.value = { stampId: id, width: stamp.width, height: stamp.height, pixels, base: pixels };
      nameMotif(id);
    });

  /** @param {number} width @param {number} height in tiles */
  function resizeMotif(width, height) {
    if (!motif.value || (width === motif.value.width && height === motif.value.height)) return;
    const { tileWidth, tileHeight } = tileset.value;
    const { pixels } = paste(createImage(width * tileWidth, height * tileHeight), motifImage(motif.value), { x: 0, y: 0 });
    selection.value = null;
    change((now) => now, { motif: { ...motif.value, width, height, pixels } });
  }

  function saveMotif() {
    if (!motif.value) return;
    const id = openStampEntry.value?.id ?? newId();
    const name = cleanName(motifName.value) || openStampEntry.value?.name || 'Neuer Stempel';
    const content = { id, name, tilesetId: tileset.value.id, motif: motifImage(motif.value) };
    change((now) => saveStamp(now, content, newId), {
      motif: { ...motif.value, stampId: id, base: motif.value.pixels },
    });
    motifName.value = name;
  }

  /** @param {string} id */
  function deleteStamp(id) {
    const isOpen = motif.value?.stampId === id;
    selection.value = null;
    change((now) => removeStamp(now, id), isOpen ? { motif: null } : {});
    if (isOpen) newMotif();
  }

  chooseFirst();
  setLeaveGuard((hash) => {
    if (!unsavedMotif.value) return true;
    if (hash !== null) leaveMotif(() => (location.hash = hash));
    return false;
  });
  onScopeDispose(() => setLeaveGuard(null));

  return reactive({
    game, palette, tileset, tile, tileIndex, stamps, image, tool, slot, selection, clipboard, drawing, trialPalette,
    motif, motifName, motifParts, unsavedMotif, openStampEntry, pending, animated, maxAnimation, canRotate,
    canUndo: computed(() => history.value.past.length > 0),
    canRedo: computed(() => history.value.future.length > 0),
    undo: () => travel(undo),
    redo: () => travel(redo),
    setPixels, lift, drop, clearSelection, copySelection, pasteClipboard, chooseTool,
    mirror: () => transform(mirror),
    rotate: () => transform(rotate),
    chooseTile, appendTile, copyTile, deleteTile, sortTile, animate, chooseTileset, newTileset, deleteTileset,
    renameTileset: (id, name) => write(renameTileset(game.value, id, name)),
    leaveMotif, newMotif, openStamp, resizeMotif, saveMotif, deleteStamp,
    renameStamp(id, name) {
      change((now) => renameStamp(now, id, name));
      if (motif.value?.stampId === id) nameMotif(id);
    },
    changeColor: (color) => change((now) => setColor(now, slot.value, color)),
  });
}

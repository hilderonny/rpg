// State of the world editor and everything that changes it. Mechanisms: docs/architecture/world-editor.md
import { computed, inject, reactive, ref, shallowRef, toRef } from '../vendor/vue.esm-browser.prod.js';
import { limitView, zoomAt } from '../domain/camera.js';
import { DEFAULT_DURATION, MAX_COUNT } from '../domain/game.js';
import { canStartAt, setStart } from '../domain/start.js';
import {
  addLayer, addWorld, createWorld, duplicateWorld, editLayer, moveLayer, paintBlocked, paintCells, removeLayer,
  removeWorld, renameWorld, resizeWorld,
} from '../domain/world.js';
import { newId } from './store.js';

/** @typedef {import('../domain/game.js').Cell} Cell */
/** @typedef {import('../domain/game.js').Game} Game */
/** @typedef {import('../domain/camera.js').View} View */
/** @typedef {ReturnType<typeof createWorldEditor>} WorldEditorState */

export const WORLD_EDITOR = Symbol('world editor');
/** @returns {WorldEditorState} */
export const useWorldEditor = () => /** @type {WorldEditorState} */ (inject(WORLD_EDITOR));

export const ZOOMS = [1, 2, 3, 4];
/** Tile id that stands for "Leer". */
export const NOTHING = 'nothing/';

/** @param {import('./workspace.js').Workspace} workspace */
export function createWorldEditor(workspace) {
  const { change } = workspace;
  const game = computed(() => /** @type {Game} */ (workspace.game));
  const worlds = computed(() => game.value?.worlds ?? []);
  const tilesets = computed(() => game.value?.tilesets ?? []);
  const palette = computed(() => game.value.palette);

  // Choice; what is not there (any more) falls back to the first entry
  const worldId = toRef(workspace, 'worldId');
  const world = computed(() => worlds.value.find((entry) => entry.id === worldId.value) ?? worlds.value[0]);
  /** Chosen layer by world. */
  const layerIds = ref({});
  const layer = computed(() => {
    const layers = world.value?.layers ?? [];
    const id = isWalkability.value ? world.value?.characterLayerId : layerIds.value[world.value?.id];
    return layers.find((entry) => entry.id === id) ?? layers[0];
  });
  /** Another layer leaves the view of walkability. @param {string} id */
  function chooseLayer(id) {
    if (isWalkability.value && id === layer.value.id) return;
    showWalkability(false);
    layerIds.value = { ...layerIds.value, [world.value.id]: id };
  }

  // Walkability: a view of its own, always on the layer of the characters. Layer and fading of the tiles wait meanwhile.

  const isWalkability = ref(false);
  /** The pen blocks cells, else it frees them. */
  const isBlocking = ref(true);
  /** Fading of the other layers in the two views. */
  const fades = ref({ tiles: false, walkability: true });
  const fade = computed({
    get: () => (isWalkability.value ? fades.value.walkability : fades.value.tiles),
    set: (value) => (fades.value = { ...fades.value, [isWalkability.value ? 'walkability' : 'tiles']: value }),
  });
  /** @param {boolean} isOn */
  function showWalkability(isOn) {
    if (isOn === isWalkability.value) return;
    isWalkability.value = isOn;
    isPlacing.value = false;
    fades.value = { ...fades.value, walkability: true };
  }

  // Start point

  /** The next click sets the flag. */
  const isPlacing = ref(false);
  /** @param {import('../domain/paint.js').Point} cell */
  const canPlace = (cell) => canStartAt(game.value, world.value.id, cell);
  /** On a blocked cell nothing happens, the next click counts. @param {import('../domain/paint.js').Point} cell */
  function placeStart(cell) {
    if (!canPlace(cell)) return;
    const inWorld = world.value.id;
    change((now) => setStart(now, inWorld, cell));
    isPlacing.value = false;
  }

  // Pen

  /** Tilesets whose tiles fill a cell of the world. */
  const fitting = computed(() =>
    tilesets.value.filter(
      ({ usage, tileWidth, tileHeight }) =>
        usage === 'world' && tileWidth === world.value?.cellWidth && tileHeight === world.value.cellHeight,
    ),
  );
  const tilesetId = ref('');
  const tileId = ref('');
  const tileset = computed(() => fitting.value.find((entry) => entry.id === tilesetId.value) ?? fitting.value[0]);
  /** -1: the pen empties cells. */
  const tileIndex = computed(() => {
    if (!tileset.value || tileId.value === NOTHING) return -1;
    return Math.max(0, tileset.value.tiles.findIndex((tile) => tile.id === tileId.value));
  });
  /** Animation by tile, as last used. @type {import('vue').Ref<Record<string, { count: number, duration: number }>>} */
  const animations = ref({});
  const maxCount = computed(() => Math.min(MAX_COUNT, tileset.value.tiles.length - tileIndex.value));
  /** What the pen puts into a cell. @type {import('vue').ComputedRef<Cell|null>} */
  const brush = computed(() => {
    if (tileIndex.value < 0) return null;
    const { id } = tileset.value.tiles[tileIndex.value];
    const { count, duration } = animations.value[`${tileset.value.id}/${id}`] ?? { count: 1, duration: DEFAULT_DURATION };
    return { tilesetId: tileset.value.id, tileId: id, count: Math.min(count, maxCount.value), duration };
  });
  /** @param {{ count?: number, duration?: number }} fields */
  function animate(fields) {
    if (!brush.value) return;
    const { count, duration } = brush.value;
    animations.value = { ...animations.value, [`${brush.value.tilesetId}/${brush.value.tileId}`]: { count, duration, ...fields } };
  }

  /** @param {import('../domain/paint.js').Point[]} points cells the pointer went through */
  function paint(points) {
    if (isWalkability.value) {
      const [inWorld, isBlocked] = [world.value.id, isBlocking.value];
      change((now) => paintBlocked(now, inWorld, points, isBlocked));
      return;
    }
    if (!fitting.value.length && tileId.value !== NOTHING) return;
    const [inWorld, onLayer, cell] = [world.value.id, layer.value.id, brush.value];
    if (isHidden(onLayer)) toggleLayer(onLayer);
    change((now) => paintCells(now, inWorld, onLayer, points, cell));
  }

  // View, not stored

  /** Layers out of sight, as "world/layer". @type {import('vue').Ref<string[]>} */
  const hidden = ref([]);
  const keyOf = (/** @type {string} */ id) => `${world.value.id}/${id}`;
  const isHidden = (/** @type {string} */ id) => hidden.value.includes(keyOf(id));
  /** @param {string} id */
  function toggleLayer(id) {
    hidden.value = isHidden(id) ? hidden.value.filter((key) => key !== keyOf(id)) : [...hidden.value, keyOf(id)];
  }
  const grid = ref(true);
  /** Size of the map on the screen. */
  const room = shallowRef({ width: 0, height: 0 });
  /** By world. @type {import('vue').ShallowRef<Record<string, View>>} */
  const views = shallowRef({});
  const view = computed(() => {
    const { id, width, height, cellWidth, cellHeight } = world.value;
    return limitView(views.value[id] ?? { x: 0, y: 0, zoom: 2 }, room.value, { width: width * cellWidth, height: height * cellHeight });
  });
  /** @param {View} next */
  const look = (next) => (views.value = { ...views.value, [world.value.id]: next });
  /** @param {1|-1} step @param {import('../domain/paint.js').Point} [point] stays where it is; the middle by default */
  function zoom(step, point = { x: room.value.width / 2, y: room.value.height / 2 }) {
    const next = ZOOMS[ZOOMS.indexOf(view.value.zoom) + step];
    if (next) look(zoomAt(view.value, point, next));
  }

  // Worlds and layers

  /** @param {string} id */
  function copyWorld(id) {
    const copyId = newId();
    change((now) => duplicateWorld(now, id, copyId));
    worldId.value = copyId;
  }

  /** @param {string} name */
  function newLayer(name) {
    const id = newId();
    const [inWorld, below] = [world.value.id, layer.value.id];
    change((now) => addLayer(now, inWorld, below, name, () => id));
    chooseLayer(id);
  }

  return reactive({
    game, worlds, tilesets, palette, world, layer, fitting, tileset, tileIndex, brush, maxCount, grid, fade, room, view,
    chooseWorld: (id) => (worldId.value = id),
    chooseLayer,
    isWalkability, showWalkability, isBlocking, isPlacing, canPlace, placeStart,
    chooseTileset(id) {
      tilesetId.value = id;
      if (tileId.value !== NOTHING) tileId.value = '';
    },
    chooseTile: (id) => (tileId.value = id),
    animate, paint, isHidden, toggleLayer, look, zoom,
    newWorld(fields) {
      const created = createWorld(fields, newId);
      change((now) => addWorld(now, created));
      worldId.value = created.id;
    },
    copyWorld,
    renameWorld: (id, name) => change((now) => renameWorld(now, id, name)),
    resizeWorld: (id, sides) => change((now) => resizeWorld(now, id, sides)),
    deleteWorld: (id) => change((now) => removeWorld(now, id)),
    newLayer,
    editLayer: (id, fields) => change((now) => editLayer(now, world.value.id, id, fields)),
    moveLayer: (id, gap) => change((now) => moveLayer(now, world.value.id, id, gap)),
    deleteLayer: (id) => change((now) => removeLayer(now, world.value.id, id)),
  });
}

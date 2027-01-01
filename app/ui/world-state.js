// State of the world editor and everything that changes it. Mechanisms: docs/architecture/world-editor.md
import { computed, inject, reactive, ref, shallowRef, toRef, watch } from '../vendor/vue.esm-browser.prod.js';
import { limitView, zoomAt } from '../domain/camera.js';
import { DEFAULT_DURATION, MAX_COUNT } from '../domain/game.js';
import { beginThings } from '../domain/play.js';
import { findBlock } from '../domain/logic.js';
import { canStartAt, setStart, startFacing, turnStart } from '../domain/start.js';
import {
  countPlacedUses, dropRules, editPlacedRules, movePlaced, placeTemplate, placedAt, removePlaced, renamePlaced, setValue, templateById,
} from '../domain/template.js';
import { setWorldSong } from '../domain/sound.js';
import {
  addLayer, addWorld, countWorldGoals, createWorld, duplicateWorld, editLayer, moveLayer, paintBlocked, paintCells, removeLayer,
  removeWorld, renameWorld, resizeWorld,
} from '../domain/world.js';
import { shownOf } from './game-scene.js';
import { createLogic } from './logic-state.js';
import { ZOOMS } from './map-tools.js';
import { newId } from './store.js';

/** @typedef {import('../domain/game.js').Cell} Cell */
/** @typedef {import('../domain/game.js').Game} Game */
/** @typedef {import('../domain/camera.js').View} View */
/** @typedef {ReturnType<typeof createWorldEditor>} WorldEditorState */

export const WORLD_EDITOR = Symbol('world editor');
/** @returns {WorldEditorState} */
export const useWorldEditor = () => /** @type {WorldEditorState} */ (inject(WORLD_EDITOR));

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
    const id = mode.value !== 'tiles' ? world.value?.characterLayerId : layerIds.value[world.value?.id];
    return layers.find((entry) => entry.id === id) ?? layers[0];
  });
  /** Another layer leaves the view of walkability, any layer that of the objects. @param {string} id */
  function chooseLayer(id) {
    if (isWalkability.value && id === layer.value.id) return;
    showMode('tiles');
    layerIds.value = { ...layerIds.value, [world.value.id]: id };
  }

  // Walkability: a view of its own, always on the layer of the characters. Layer and fading of the tiles wait meanwhile.

  /** The view: what the pointer does. @type {import('vue').Ref<'tiles'|'walkability'|'things'>} */
  const mode = ref('tiles');
  const isWalkability = computed(() => mode.value === 'walkability');
  /** The pen blocks cells, else it frees them. */
  const isBlocking = ref(true);
  /** Fading of the other layers by view. */
  const fades = ref({ tiles: false, walkability: true, things: false });
  const fade = computed({
    get: () => fades.value[mode.value],
    set: (value) => (fades.value = { ...fades.value, [mode.value]: value }),
  });
  /** @param {'tiles'|'walkability'|'things'} next */
  function showMode(next) {
    if (next === mode.value) return;
    mode.value = next;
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

  /** Where the player looks at the flag. */
  const facing = computed(() => startFacing(game.value));
  /** @param {import('../domain/game.js').Direction} next */
  const turnFlag = (next) => change((now) => turnStart(now, next));

  // Objects and characters

  const things = computed(() => game.value?.things ?? []);
  const actors = computed(() => game.value?.actors ?? []);
  const placedList = computed(() => world.value?.placed ?? []);
  /** As the game begins with them, for the map. */
  const shownThings = computed(() => {
    if (!world.value) return [];
    const templates = { things: things.value, actors: actors.value, playerId: game.value.playerId, items: game.value.items };
    const shownWorld = { ...world.value, placed: placedList.value };
    return shownOf(templates, shownWorld, beginThings(templates, shownWorld));
  });
  /** Tab below the map. @type {import('vue').Ref<'things'|'actors'|'blocks'>} */
  const tab = ref('things');
  /** Templates of the open tab. The player character is always there already. */
  const placeable = computed(() => {
    if (tab.value === 'blocks') return [];
    return tab.value === 'things' ? things.value : actors.value.filter(({ id }) => id !== game.value.playerId);
  });
  /** By tab: id of the template that a click places; NOTHING removes. */
  const templateIds = ref({ things: '', actors: '', blocks: '' });
  const isRemoving = computed(() => templateIds.value[tab.value] === NOTHING);
  const placing = computed(() =>
    isRemoving.value ? undefined : (placeable.value.find(({ id }) => id === templateIds.value[tab.value]) ?? placeable.value[0]),
  );
  /** @param {string} id */
  const chooseTemplate = (id) => (templateIds.value = { ...templateIds.value, [tab.value]: id });
  /** Chosen object or character by world. */
  const placedIds = ref({});
  const placed = computed(() => placedList.value.find(({ id }) => id === placedIds.value[world.value.id]) ?? null);
  /** @param {import('../domain/game.js').Placed} entry */
  const templateOf = (entry) => templateById(game.value, entry.thingId);
  const placedTemplate = computed(() => (placed.value && templateOf(placed.value)) ?? null);
  /** @param {string} id */
  const choosePlaced = (id) => (placedIds.value = { ...placedIds.value, [world.value.id]: id });
  /** Asked before something else gets lost with it. @type {import('vue').ShallowRef<{ placed: import('../domain/game.js').Placed, worldId: string, blocks: number }|null>} */
  const removal = shallowRef(null);

  /** Whose logic is edited. */
  const logicOwner = computed(() =>
    placed.value && placedTemplate.value
      ? { template: placedTemplate.value, world: world.value, rules: placed.value.rules ?? placedTemplate.value.rules }
      : null,
  );
  const logic = createLogic({
    game,
    owner: logicOwner,
    edit(edit) {
      const [inWorld, { id }] = [world.value.id, placed.value];
      change((now) => editPlacedRules(now, inWorld, id, edit, newId));
    },
    openWorldId: () => world.value.id,
    aim: (blockId) => (logic.aimedId = logic.aimedId === blockId ? '' : blockId),
  });
  /** The block whose target is being clicked, as long as it exists. */
  const aimed = computed(() =>
    logic.aimedId && mode.value === 'things' ? findBlock(logic.rules, logic.aimedId)?.block : undefined,
  );
  // Another object, world or view ends it
  watch(() => [placed.value?.id, world.value?.id, mode.value], () => (logic.aimedId = ''), { flush: 'sync' });
  /** @param {string} target */
  function aimAt(target) {
    const block = aimed.value;
    logic.aimedId = '';
    if (block) logic.setTarget(block, target === placed.value?.id ? 'self' : target);
  }

  /** @param {import('../domain/paint.js').Point[]} points */
  function placeAt(points) {
    const [inWorld, templateId] = [world.value.id, placing.value?.id];
    if (!templateId) return;
    const before = placedList.value.length;
    change((now) => placeTemplate(now, inWorld, templateId, points, newId));
    if (placedList.value.length > before) choosePlaced(/** @type {any} */ (placedList.value.at(-1)).id);
  }
  /** Asks if it has its own logic or if blocks of others mean it. @param {import('../domain/game.js').Placed} entry */
  function askRemoval(entry) {
    const blocks = countPlacedUses(game.value, world.value.id, entry.id);
    const question = { placed: entry, worldId: world.value.id, blocks };
    if (blocks || entry.rules) removal.value = question;
    else remove(question);
  }
  function remove({ placed: { id }, worldId: inWorld }) {
    removal.value = null;
    change((now) => removePlaced(now, inWorld, id));
  }
  /** @param {(game: Game, worldId: string, placedId: string) => Game} edit */
  function changePlaced(edit) {
    const [inWorld, id] = [world.value.id, placed.value?.id];
    if (id) change((now) => edit(now, inWorld, id));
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
    game, worlds, tilesets, palette, world, layer, fitting, tileset, tileIndex, brush, grid, fade, room, view,
    chooseWorld: (id) => (worldId.value = id),
    chooseLayer,
    mode, showMode, isWalkability, isBlocking, isPlacing, canPlace, placeStart, facing, turnFlag,
    chooseTileset(id) {
      tilesetId.value = id;
      if (tileId.value !== NOTHING) tileId.value = '';
    },
    chooseTile: (id) => (tileId.value = id),
    shownThings, tab, placeable, placing, chooseTemplate, isRemoving, placed, templateOf, placedTemplate, choosePlaced, placeAt, askRemoval, removal, remove, logic, aimed, aimAt,
    placedAt: (cell) => placedAt(world.value, cell),
    movePlaced: (id, cell) => change((now) => movePlaced(now, world.value.id, id, cell)),
    renamePlaced: (name) => changePlaced((now, inWorld, id) => renamePlaced(now, inWorld, id, name)),
    setValue: (propertyId, value) => changePlaced((now, inWorld, id) => setValue(now, inWorld, id, propertyId, value)),
    dropRules: () => changePlaced(dropRules),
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
    songs: computed(() => game.value?.songs ?? []),
    setSong: (songId) => change((now) => setWorldSong(now, world.value.id, songId)),
    goalsInWorld: (id) => countWorldGoals(game.value, id),
    newLayer,
    editLayer: (id, fields) => change((now) => editLayer(now, world.value.id, id, fields)),
    moveLayer: (id, gap) => change((now) => moveLayer(now, world.value.id, id, gap)),
    deleteLayer: (id) => change((now) => removeLayer(now, world.value.id, id)),
  });
}

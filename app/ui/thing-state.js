// State of the editor of objects and everything that changes it. Mechanisms: docs/architecture/objects.md
import { computed, inject, reactive, ref } from '../vendor/vue.esm-browser.prod.js';
import { MAX_COUNT } from '../domain/game.js';
import {
  addProperty, addThing, countPropertyUses, countThingUses, createThing, duplicateThing, editProperty, editRules, editThing, removeProperty,
  removeThing, renameThing,
} from '../domain/thing.js';
import { createLogic } from './logic-state.js';
import { newId } from './store.js';

/** @typedef {import('../domain/game.js').Game} Game */
/** @typedef {ReturnType<typeof createThingEditor>} ThingEditorState */

export const THING_EDITOR = Symbol('object editor');
/** @returns {ThingEditorState} */
export const useThingEditor = () => /** @type {ThingEditorState} */ (inject(THING_EDITOR));

/** @param {import('./workspace.js').Workspace} workspace */
export function createThingEditor(workspace) {
  const { change } = workspace;
  const game = computed(() => /** @type {Game} */ (workspace.game));
  const things = computed(() => game.value?.things ?? []);
  const tilesets = computed(() => (game.value?.tilesets ?? []).filter(({ usage }) => usage === 'world'));
  const palette = computed(() => game.value.palette);

  // What is not there (any more) falls back to the first entry
  const thingId = ref('');
  const thing = computed(() => things.value.find((entry) => entry.id === thingId.value) ?? things.value[0]);

  /** The picture with what is needed to show it; count: tiles that are really there. */
  const shown = computed(() => {
    const picture = thing.value?.picture;
    const tileset = picture && tilesets.value.find((entry) => entry.id === picture.tilesetId);
    if (!tileset) return null;
    const index = tileset.tiles.findIndex((tile) => tile.id === picture.tileId);
    return { picture, tileset, index, count: Math.min(picture.count, tileset.tiles.length - index, MAX_COUNT) };
  });

  const logic = createLogic({
    game,
    owner: computed(() => (thing.value ? { thing: thing.value, world: null, rules: thing.value.rules } : null)),
    edit(edit) {
      const { id } = thing.value;
      change((now) => editRules(now, id, edit));
    },
    openWorldId: () => workspace.worldId,
  });

  /** @param {Parameters<typeof editThing>[2]} fields */
  function edit(fields) {
    const { id } = thing.value;
    change((now) => editThing(now, id, fields));
  }

  return reactive({
    game, things, tilesets, palette, thing, shown, logic, edit,
    chooseThing: (id) => (thingId.value = id),
    animate: (fields) => shown.value && edit({ picture: { ...shown.value.picture, count: shown.value.count, ...fields } }),
    /** @param {string} name */
    newThing(name) {
      const created = createThing(name, newId);
      change((now) => addThing(now, created));
      thingId.value = created.id;
    },
    /** @param {string} id */
    copyThing(id) {
      const copyId = newId();
      change((now) => duplicateThing(now, id, copyId));
      thingId.value = copyId;
    },
    renameThing: (id, name) => change((now) => renameThing(now, id, name)),
    deleteThing: (id) => change((now) => removeThing(now, id)),
    usesOfThing: (id) => countThingUses(game.value, id),
    // The object is named, because a dialog can stay open while another one is chosen
    newProperty: (id, fields) => change((now) => addProperty(now, id, { ...fields, id: newId() })),
    editProperty: (id, propertyId, fields) => change((now) => editProperty(now, id, propertyId, fields)),
    deleteProperty: (id, propertyId) => change((now) => removeProperty(now, id, propertyId)),
    usesOfProperty: (id, propertyId) => countPropertyUses(game.value, id, propertyId),
  });
}

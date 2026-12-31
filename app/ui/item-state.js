// State of the editor of items and everything that changes it.
import { computed, inject, reactive, ref } from '../vendor/vue.esm-browser.prod.js';
import {
  addItem, countItemUses, createItem, duplicateItem, editItem, grantable, itemPicture, moveItem, removeItem, toggleGrant,
} from '../domain/item.js';
import { withLine } from '../domain/logic.js';
import { showsSameTile } from '../domain/thing.js';
import { newId } from './store.js';

export const ITEM_EDITOR = Symbol('item editor');
/** @returns {ReturnType<typeof createItemEditor>} */
export const useItemEditor = () => /** @type {any} */ (inject(ITEM_EDITOR));

/** @param {import('./workspace.js').Workspace} workspace */
export function createItemEditor(workspace) {
  const { change } = workspace;
  const game = computed(() => /** @type {import('../domain/game.js').Game} */ (workspace.game));
  const items = computed(() => game.value?.items ?? []);
  const tilesets = computed(() => (game.value?.tilesets ?? []).filter(({ usage }) => usage === 'world'));

  // What is not there (any more) falls back to the first entry
  const itemId = ref('');
  const item = computed(() => items.value.find(({ id }) => id === itemId.value) ?? items.value[0]);

  /** Opened by hand, else that of the picture. */
  const tilesetId = ref('');
  const tileset = computed(
    () => tilesets.value.find(({ id }) => id === tilesetId.value) ?? tilesets.value.find(({ id }) => id === item.value?.picture?.tilesetId) ?? tilesets.value[0],
  );
  /** Of the picture in the open tileset, else -1. */
  const tileIndex = computed(() => {
    const picture = item.value?.picture;
    return picture && picture.tilesetId === tileset.value?.id ? tileset.value.tiles.findIndex(({ id }) => id === picture.tileId) : -1;
  });

  /** @param {string} id */
  function chooseItem(id) {
    itemId.value = id;
    tilesetId.value = '';
  }
  /** @param {Parameters<typeof editItem>[2]} fields */
  function edit(fields) {
    const { id } = item.value;
    change((now) => editItem(now, id, fields));
  }

  return reactive({
    game, items, tilesets, item, tileset, tileIndex, chooseItem, edit,
    palette: computed(() => game.value.palette),
    grantable: computed(() => grantable(game.value)),
    /** @param {string} propertyId */
    toggle(propertyId) {
      const { id } = item.value;
      change((now) => toggleGrant(now, id, propertyId));
    },
    /** @param {0|1} at @param {string} line */
    write: (at, line) => edit({ text: withLine(item.value.text, at, line) }),
    chooseTileset: (id) => (tilesetId.value = id),
    /** @param {string} tileId */
    chooseTile(tileId) {
      const picture = itemPicture(tileset.value.id, tileId);
      if (!showsSameTile(picture, item.value.picture)) edit({ picture });
    },
    /** The open tileset stays in view. */
    clearPicture() {
      tilesetId.value = tileset.value.id;
      edit({ picture: null });
    },
    /** @param {string} name */
    newItem(name) {
      const created = createItem(name, newId);
      const open = tileset.value?.id ?? '';
      change((now) => addItem(now, created));
      itemId.value = created.id;
      tilesetId.value = open;
    },
    /** @param {string} id */
    copyItem(id) {
      const copyId = newId();
      change((now) => duplicateItem(now, id, copyId));
      chooseItem(copyId);
    },
    renameItem: (id, name) => change((now) => editItem(now, id, { name })),
    sortItem(id, gap) {
      itemId.value = item.value.id; // else the first entry would stay open, whichever it is
      change((now) => moveItem(now, id, gap));
    },
    deleteItem: (id) => change((now) => removeItem(now, id)),
    usesOfItem: (id) => countItemUses(game.value, id),
  });
}

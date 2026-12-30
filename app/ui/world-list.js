// Left side, upper part: the worlds of the game.
import { computed, shallowRef } from '../vendor/vue.esm-browser.prod.js';
import { tileImage } from '../domain/tileset.js';
import { MoreMenu, NameDialog, RpgButton, RpgDialog, TilePicture } from './base.js';
import { PixelIcon } from './icons.js';
import { blocksLossText } from './texts.js';
import { SizeDialog, WorldDialog } from './world-dialogs.js';
import { useWorldEditor } from './world-state.js';

const SIZE = 32;

export const WorldList = {
  components: { MoreMenu, NameDialog, PixelIcon, RpgButton, RpgDialog, SizeDialog, TilePicture, WorldDialog },
  setup() {
    const editor = useWorldEditor();
    /** The open dialog: { kind: 'new' | 'rename' | 'size' | 'delete', world?, goals? } goals: blocks that lead there */
    const dialog = shallowRef(null);
    const close = () => (dialog.value = null);
    const menuOf = (world) => [
      ['Umbenennen', () => (dialog.value = { kind: 'rename', world })],
      ['Größe ändern', () => (dialog.value = { kind: 'size', world })],
      ['Duplizieren', () => editor.copyWorld(world.id)],
      ['Löschen', () => (dialog.value = { kind: 'delete', world, goals: editor.goalsInWorld(world.id) })],
    ];
    const entries = computed(() => editor.worlds.map((world) => ({ world, sign: signOf(world, editor.tilesets) })));
    return { editor, dialog, close, menuOf, entries, blocksLossText };
  },
  template: `
    <h3>Welten</h3>
    <div v-for="{ world, sign } in entries" :key="world.id" class="entry" :class="{ on: world.id === editor.world.id }">
      <button type="button" class="entry-button" :aria-current="world.id === editor.world.id" :title="world.name"
        @click="editor.chooseWorld(world.id)">
        <span class="sign"><TilePicture v-if="sign" v-bind="sign" :palette="editor.palette"/></span>
        <span class="entry-name">{{ world.name }}</span>
        <span v-if="world.id !== editor.world.id" class="muted">{{ world.width }} × {{ world.height }}</span>
      </button>
      <MoreMenu v-if="world.id === editor.world.id" dots :entries="menuOf(world)" :label="'Mehr zu ' + world.name"/>
    </div>
    <RpgButton @click="dialog = { kind: 'new' }"><PixelIcon name="plus"/>Neue Welt</RpgButton>

    <WorldDialog v-if="dialog?.kind === 'new'" @close="close" @done="(fields) => { close(); editor.newWorld(fields); }"/>
    <NameDialog v-if="dialog?.kind === 'rename'" title="Welt umbenennen" action="Übernehmen" :start="dialog.world.name"
      @close="close" @done="(name) => { editor.renameWorld(dialog.world.id, name); close(); }"/>
    <SizeDialog v-if="dialog?.kind === 'size'" :world="dialog.world" :game="editor.game"
      @close="close" @done="(sides) => { editor.resizeWorld(dialog.world.id, sides); close(); }"/>
    <RpgDialog v-if="dialog?.kind === 'delete'" title="Welt löschen?" @close="close">
      <p>„{{ dialog.world.name }}“ wird mit allen Ebenen gelöscht. Die Tilesets bleiben.</p>
      <p v-if="dialog.goals">{{ blocksLossText(dialog.goals, 'Ziel') }}</p>
      <template #buttons>
        <RpgButton @click="close">Abbrechen</RpgButton>
        <RpgButton gold @click="editor.deleteWorld(dialog.world.id); close()">Löschen</RpgButton>
      </template>
    </RpgDialog>`,
};

/** The first painted cell, from the lowest layer up. */
function signOf(world, tilesets) {
  for (const { cells } of world.layers) {
    const cell = cells.find((entry) => entry !== null);
    const tileset = cell && tilesets.find((entry) => entry.id === cell.tilesetId);
    const tile = tileset?.tiles.find((entry) => entry.id === cell.tileId);
    if (tile) {
      const picture = tileImage(tile, tileset);
      return { ...picture, scale: Math.min(SIZE / picture.width, SIZE / picture.height) };
    }
  }
  return null;
}

// Left side: all tilesets of the game, sorted by usage.
import { computed, shallowRef } from '../vendor/vue.esm-browser.prod.js';
import { isEmpty, trim } from '../domain/paint.js';
import { stampsOf, tileImage } from '../domain/tileset.js';
import { MoreMenu, NameDialog, RpgButton, RpgDialog, TilePicture, scaleToFit } from './base.js';
import { useEditor } from './editor.js';
import { PixelIcon } from './icons.js';
import { listText } from './texts.js';
import { TilesetDialog, USAGE_NAMES } from './tileset-dialog.js';

const SIZE = 32;

export const TilesetList = {
  components: { MoreMenu, NameDialog, PixelIcon, RpgButton, RpgDialog, TilePicture, TilesetDialog },
  setup() {
    const editor = useEditor();
    /** The open dialog: { kind: 'new' | 'rename' | 'delete', tileset? } */
    const dialog = shallowRef(null);
    const close = () => (dialog.value = null);

    const groups = computed(() =>
      Object.entries(USAGE_NAMES)
        .map(([usage, name]) => ({
          name,
          entries: editor.game.tilesets
            .filter((tileset) => tileset.usage === usage)
            .map((tileset) => ({ tileset, sign: signOf(tileset) })),
        }))
        .filter((group) => group.entries.length),
    );
    const menuOf = (tileset) => [
      ['Umbenennen', () => (dialog.value = { kind: 'rename', tileset })],
      ['Löschen', () => (dialog.value = { kind: 'delete', tileset })],
    ];
    const stampNames = computed(() => listText(stampsOf(editor.game, dialog.value.tileset.id).map((stamp) => stamp.name)));
    return { editor, dialog, close, groups, menuOf, stampNames };
  },
  template: `
    <nav class="panel tilesets" aria-label="Tilesets">
      <template v-for="group in groups" :key="group.name">
        <h3>{{ group.name }}</h3>
        <div v-for="{ tileset, sign } in group.entries" :key="tileset.id" class="entry" :class="{ on: tileset.id === editor.tileset.id }">
          <button type="button" class="entry-button" :aria-current="tileset.id === editor.tileset.id" :title="tileset.name"
            @click="editor.chooseTileset(tileset.id)">
            <span class="sign"><TilePicture v-if="sign" v-bind="sign" :palette="editor.palette"/></span>
            <span class="entry-name">{{ tileset.name }}</span>
            <span v-if="tileset.id !== editor.tileset.id" class="muted">{{ tileset.tiles.length }}</span>
          </button>
          <MoreMenu v-if="tileset.id === editor.tileset.id" dots :entries="menuOf(tileset)" :label="'Mehr zu ' + tileset.name"/>
        </div>
      </template>
      <RpgButton @click="dialog = { kind: 'new' }"><PixelIcon name="plus"/>Neues Tileset</RpgButton>
    </nav>

    <TilesetDialog v-if="dialog?.kind === 'new'" @close="close" @done="(fields) => { close(); editor.newTileset(fields); }"/>
    <NameDialog v-if="dialog?.kind === 'rename'" title="Tileset umbenennen" action="Übernehmen" :start="dialog.tileset.name"
      @close="close" @done="(name) => { editor.renameTileset(dialog.tileset.id, name); close(); }"/>
    <RpgDialog v-if="dialog?.kind === 'delete'" title="Tileset löschen?" @close="close">
      <p>„{{ dialog.tileset.name }}“ wird mit allen Tiles gelöscht<template v-if="stampNames">, samt {{ stampNames }} aus den Stempeln</template>. Das lässt sich nicht rückgängig machen.</p>
      <template #buttons>
        <RpgButton @click="close">Abbrechen</RpgButton>
        <RpgButton gold @click="editor.deleteTileset(dialog.tileset.id); close()">Löschen</RpgButton>
      </template>
    </RpgDialog>`,
};

/** The first painted tile without its empty border. */
function signOf(tileset) {
  const tile = tileset.tiles.find((entry) => !isEmpty(entry));
  if (!tile) return null;
  const picture = trim(tileImage(tile, tileset));
  return { ...picture, scale: scaleToFit(picture.width, picture.height, SIZE, SIZE) };
}

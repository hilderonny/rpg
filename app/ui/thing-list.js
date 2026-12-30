// Left side: the objects of the game.
import { computed, shallowRef } from '../vendor/vue.esm-browser.prod.js';
import { MoreMenu, NameDialog, RpgButton, RpgDialog, TilePicture, signOfTemplate } from './base.js';
import { PixelIcon } from './icons.js';
import { blocksLossText, countText } from './texts.js';
import { useThingEditor } from './thing-state.js';

export const ThingList = {
  components: { MoreMenu, NameDialog, PixelIcon, RpgButton, RpgDialog, TilePicture },
  setup() {
    const editor = useThingEditor();
    /** The open dialog: { kind: 'new' | 'rename' | 'delete', thing?, uses? } */
    const dialog = shallowRef(null);
    const close = () => (dialog.value = null);
    const menuOf = (thing) => [
      ['Umbenennen', () => (dialog.value = { kind: 'rename', thing })],
      ['Duplizieren', () => editor.copyThing(thing.id)],
      ['Löschen', () => (dialog.value = { kind: 'delete', thing, uses: editor.usesOfThing(thing.id) })],
    ];
    const entries = computed(() => editor.things.map((thing) => ({ thing, sign: signOfTemplate(thing, editor.tilesets) })));
    return { editor, dialog, close, menuOf, entries, countText, blocksLossText };
  },
  template: `
    <nav class="panel tilesets" aria-label="Objekte">
      <h3>Objekte</h3>
      <div v-for="{ thing, sign } in entries" :key="thing.id" class="entry" :class="{ on: thing.id === editor.thing.id }">
        <button type="button" class="entry-button" :aria-current="thing.id === editor.thing.id" :title="thing.name" @click="editor.chooseThing(thing.id)">
          <span class="sign"><TilePicture v-if="sign" v-bind="sign" :palette="editor.palette"/></span>
          <span class="entry-name">{{ thing.name }}</span>
        </button>
        <MoreMenu v-if="thing.id === editor.thing.id" dots :entries="menuOf(thing)" :label="'Mehr zu ' + thing.name"/>
      </div>
      <RpgButton @click="dialog = { kind: 'new' }"><PixelIcon name="plus"/>Neues Objekt</RpgButton>
      <p class="muted layer-note">Einmal bauen, beliebig oft in Welten setzen.</p>
    </nav>

    <NameDialog v-if="dialog?.kind === 'new'" title="Neues Objekt" action="Anlegen"
      @close="close" @done="(name) => { close(); editor.newThing(name); }"/>
    <NameDialog v-if="dialog?.kind === 'rename'" title="Objekt umbenennen" action="Übernehmen" :start="dialog.thing.name"
      @close="close" @done="(name) => { editor.renameThing(dialog.thing.id, name); close(); }"/>
    <RpgDialog v-if="dialog?.kind === 'delete'" title="Objekt löschen?" @close="close">
      <p>„{{ dialog.thing.name }}“ wird gelöscht<template v-if="dialog.uses.placed">, auch {{ countText(dialog.uses.placed, 'gesetztes Objekt', 'gesetzte Objekte') }} in deinen Welten</template>. Die Tiles bleiben.</p>
      <p v-if="dialog.uses.blocks">{{ blocksLossText(dialog.uses.blocks, 'Ziel') }}</p>
      <template #buttons>
        <RpgButton @click="close">Abbrechen</RpgButton>
        <RpgButton gold @click="editor.deleteThing(dialog.thing.id); close()">Löschen</RpgButton>
      </template>
    </RpgDialog>`,
};

// Right side: picture, animation and properties of an object.
import { ref, shallowRef } from '../vendor/vue.esm-browser.prod.js';
import { MAX_NUMBER } from '../domain/logic.js';
import { showsSameTile } from '../domain/thing.js';
import { NameDialog, RpgButton, RpgDialog } from './base.js';
import { AnimationSettings, TileFacts } from './cell-settings.js';
import { SlotMenu, SlotNumber } from './logic-slots.js';
import { PictureDialog } from './picture-dialog.js';
import { blocksLossText, countText } from './texts.js';
import { useThingEditor } from './thing-state.js';

/** Value of a property: yes or no, or a number. Emits: choose(value) */
export const PropertyValue = {
  components: { SlotMenu, SlotNumber },
  props: { value: { type: [Boolean, Number], required: true }, label: { type: String, required: true } },
  emits: ['choose'],
  setup: () => ({ YES_NO: [[true, 'ja'], [false, 'nein']], MAX_NUMBER }),
  template: `
    <SlotNumber v-if="typeof value === 'number'" :value="value" :min="-MAX_NUMBER" :max="MAX_NUMBER" :label="label" @choose="(next) => $emit('choose', next)"/>
    <SlotMenu v-else :value="value" :options="YES_NO" :label="label" @choose="(next) => $emit('choose', next)"/>`,
};

/** Emits: close, done({ name, initial }) */
const PropertyDialog = {
  components: { RpgButton, RpgDialog },
  emits: ['close', 'done'],
  setup(props, { emit }) {
    const name = ref('');
    const initial = ref(/** @type {boolean|number} */ (false));
    return { name, initial, submit: () => name.value.trim() && emit('done', { name: name.value, initial: initial.value }) };
  },
  template: `
    <RpgDialog title="Neue Eigenschaft" @close="$emit('close')">
      <form id="property-form" @submit.prevent="submit">
        <label for="property-name"><h3>Name</h3></label>
        <input id="property-name" v-model="name" class="field" maxlength="60" autocomplete="off" placeholder="zum Beispiel offen" autofocus>
        <h3 class="question">Was steht darin?</h3>
        <div class="choices">
          <button type="button" class="choice" :class="{ on: initial === false }" :aria-pressed="initial === false" @click="initial = false">Ja/Nein</button>
          <button type="button" class="choice" :class="{ on: initial === 0 }" :aria-pressed="initial === 0" @click="initial = 0">Zahl</button>
        </div>
      </form>
      <template #buttons>
        <RpgButton @click="$emit('close')">Abbrechen</RpgButton>
        <RpgButton gold type="submit" form="property-form" :disabled="!name.trim()">Anlegen</RpgButton>
      </template>
    </RpgDialog>`,
};

export const ThingSettings = {
  components: { AnimationSettings, NameDialog, PictureDialog, PropertyDialog, PropertyValue, RpgButton, RpgDialog, TileFacts },
  setup() {
    const editor = useThingEditor();
    /** The open dialog: { kind: 'picture' | 'new' | 'rename' | 'delete', thingId, property?, uses? } */
    const dialog = shallowRef(null);
    const close = () => (dialog.value = null);
    const open = (kind, fields = {}) => (dialog.value = { kind, thingId: editor.thing.id, ...fields });
    function choosePicture(picture) {
      close();
      if (!showsSameTile(picture, editor.thing.picture)) editor.edit({ picture });
    }
    /** Asks only if something else is lost with it. */
    function remove(property) {
      const uses = editor.usesOfProperty(editor.thing.id, property.id);
      if (uses.blocks || uses.placed) open('delete', { property, uses });
      else editor.deleteProperty(editor.thing.id, property.id);
    }
    return { editor, dialog, close, open, choosePicture, remove, blocksLossText, countText };
  },
  template: `
    <aside class="panel side">
      <section>
        <h3>Bild</h3>
        <TileFacts v-if="editor.shown" :tileset="editor.shown.tileset" :palette="editor.palette" :index="editor.shown.index"/>
        <p v-else class="muted start-note">Noch ohne Bild. Im Spiel ist das Objekt so nicht zu sehen.</p>
        <RpgButton class="picture-button" @click="open('picture')">Bild wählen</RpgButton>
      </section>
      <AnimationSettings v-if="editor.shown" :tileset="editor.shown.tileset" :palette="editor.palette" :index="editor.shown.index"
        :count="editor.shown.count" :duration="editor.shown.picture.duration" @change="editor.animate"/>
      <section>
        <h3>Eigenschaften</h3>
        <div class="property"><span>begehbar</span>
          <PropertyValue :value="editor.thing.isWalkable" label="begehbar" @choose="(isWalkable) => editor.edit({ isWalkable })"/></div>
        <div v-for="property in editor.thing.properties" :key="property.id" class="property">
          <button type="button" class="property-name" title="Umbenennen" @click="open('rename', { property })">{{ property.name }}</button>
          <PropertyValue :value="property.initial" :label="property.name" @choose="(initial) => editor.editProperty(editor.thing.id, property.id, { initial })"/>
          <button type="button" class="property-delete" :aria-label="property.name + ' löschen'" title="Löschen" @click="remove(property)">✕</button>
        </div>
        <RpgButton class="picture-button" @click="open('new')">+ Eigenschaft</RpgButton>
        <p class="muted property-note">Eigene Eigenschaften sind Ja/Nein oder eine Zahl. Hier steht, womit das Objekt beginnt.</p>
      </section>
    </aside>

    <PictureDialog v-if="dialog?.kind === 'picture'" :tilesets="editor.tilesets" :palette="editor.palette" :cell="editor.thing.picture"
      @close="close" @done="choosePicture"/>
    <PropertyDialog v-if="dialog?.kind === 'new'" @close="close" @done="(fields) => { editor.newProperty(dialog.thingId, fields); close(); }"/>
    <NameDialog v-if="dialog?.kind === 'rename'" title="Eigenschaft umbenennen" action="Übernehmen" :start="dialog.property.name"
      @close="close" @done="(name) => { editor.editProperty(dialog.thingId, dialog.property.id, { name }); close(); }"/>
    <RpgDialog v-if="dialog?.kind === 'delete'" title="Eigenschaft löschen?" @close="close">
      <p>„{{ dialog.property.name }}“ wird gelöscht<template v-if="dialog.uses.placed">, auch der eigene Wert von {{ countText(dialog.uses.placed, 'gesetzten Objekt', 'gesetzten Objekten') }}</template>.</p>
      <p v-if="dialog.uses.blocks">{{ blocksLossText(dialog.uses.blocks, 'Eigenschaft') }}</p>
      <template #buttons>
        <RpgButton @click="close">Abbrechen</RpgButton>
        <RpgButton gold @click="editor.deleteProperty(dialog.thingId, dialog.property.id); close()">Löschen</RpgButton>
      </template>
    </RpgDialog>`,
};

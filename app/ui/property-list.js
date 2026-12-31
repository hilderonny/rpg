// The properties of a template and what each begins with. Shared by the editors of objects and characters.
import { ref, shallowRef } from '../vendor/vue.esm-browser.prod.js';
import { MAX_NUMBER } from '../domain/logic.js';
import { addProperty, countPropertyUses, editProperty, removeProperty } from '../domain/template.js';
import { NameDialog, RpgButton, RpgDialog } from './base.js';
import { DIRECTIONS, SlotMenu, SlotNumber } from './logic-slots.js';
import { newId } from './store.js';
import { blocksLossText, countText } from './texts.js';

/**
 * Changes of properties. The template is named, because a dialog can stay open while another one is chosen.
 * @param {import('./workspace.js').Workspace} workspace
 */
export const propertyActions = (workspace) => ({
  add: (id, fields) => workspace.change((now) => addProperty(now, id, { ...fields, id: newId() })),
  edit: (id, propertyId, fields) => workspace.change((now) => editProperty(now, id, propertyId, fields)),
  remove: (id, propertyId) => workspace.change((now) => removeProperty(now, id, propertyId)),
  usesOf: (id, propertyId) => countPropertyUses(/** @type {any} */ (workspace.game), id, propertyId),
});

/** Value of a property: yes or no, a number, a direction or one of the options. Emits: choose(value) */
export const PropertyValue = {
  components: { SlotMenu, SlotNumber },
  props: { value: { type: [Boolean, Number, String], required: true }, label: { type: String, required: true }, options: { type: Array, default: undefined } },
  emits: ['choose'],
  setup: () => ({ YES_NO: [[true, 'ja'], [false, 'nein']], DIRECTIONS, MAX_NUMBER }),
  template: `
    <SlotNumber v-if="typeof value === 'number'" :value="value" :min="-MAX_NUMBER" :max="MAX_NUMBER" :label="label" @choose="(next) => $emit('choose', next)"/>
    <SlotMenu v-else :value="value" :options="options ?? (typeof value === 'string' ? DIRECTIONS : YES_NO)" :label="label" @choose="(next) => $emit('choose', next)"/>`,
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

/** Slot: rows for the values that every such template has. */
export const PropertyList = {
  components: { NameDialog, PropertyDialog, PropertyValue, RpgButton, RpgDialog },
  props: {
    template: { type: Object, required: true },
    /** See propertyActions. */
    actions: { type: Object, required: true },
    isCharacter: Boolean,
  },
  setup(props) {
    /** The open dialog: { kind: 'new' | 'rename' | 'delete', id, property?, uses? } */
    const dialog = shallowRef(null);
    const close = () => (dialog.value = null);
    const open = (kind, fields = {}) => (dialog.value = { kind, id: props.template.id, ...fields });
    /** Asks only if something else is lost with it. */
    function remove(property) {
      const uses = props.actions.usesOf(props.template.id, property.id);
      if (uses.blocks || uses.placed || uses.items) open('delete', { property, uses });
      else props.actions.remove(props.template.id, property.id);
    }
    const placedText = (count) => (props.isCharacter ? countText(count, 'gesetzten Figur', 'gesetzten Figuren') : countText(count, 'gesetzten Objekt', 'gesetzten Objekten'));
    return { dialog, close, open, remove, placedText, blocksLossText, countText };
  },
  template: `
    <section>
      <h3>Eigenschaften</h3>
      <slot/>
      <div v-for="property in template.properties" :key="property.id" class="property">
        <button type="button" class="property-name" title="Umbenennen" @click="open('rename', { property })">{{ property.name }}</button>
        <PropertyValue :value="property.initial" :label="property.name" @choose="(initial) => actions.edit(template.id, property.id, { initial })"/>
        <button type="button" class="property-delete" :aria-label="property.name + ' löschen'" title="Löschen" @click="remove(property)">✕</button>
      </div>
      <RpgButton class="picture-button" @click="open('new')">+ Eigenschaft</RpgButton>
      <p class="muted property-note">Eigene Eigenschaften sind Ja/Nein oder eine Zahl. Hier steht, womit {{ isCharacter ? 'die Figur' : 'das Objekt' }} beginnt.</p>
      <p v-if="isCharacter" class="muted property-note">Die Eigenschaften der Spielfigur kennt jede Welt. Dort merkt sich das Spiel, was in der Geschichte schon passiert ist.</p>
    </section>

    <PropertyDialog v-if="dialog?.kind === 'new'" @close="close" @done="(fields) => { actions.add(dialog.id, fields); close(); }"/>
    <NameDialog v-if="dialog?.kind === 'rename'" title="Eigenschaft umbenennen" action="Übernehmen" :start="dialog.property.name"
      @close="close" @done="(name) => { actions.edit(dialog.id, dialog.property.id, { name }); close(); }"/>
    <RpgDialog v-if="dialog?.kind === 'delete'" title="Eigenschaft löschen?" @close="close">
      <p>„{{ dialog.property.name }}“ wird gelöscht<template v-if="dialog.uses.placed">, auch der eigene Wert von {{ placedText(dialog.uses.placed) }}</template>.</p>
      <p v-if="dialog.uses.blocks">{{ blocksLossText(dialog.uses.blocks, 'Eigenschaft') }}</p>
      <p v-if="dialog.uses.items">{{ countText(dialog.uses.items, 'Gegenstand setzt', 'Gegenstände setzen') }} sie dann nicht mehr auf „ja“.</p>
      <template #buttons>
        <RpgButton @click="close">Abbrechen</RpgButton>
        <RpgButton gold @click="actions.remove(dialog.id, dialog.property.id); close()">Löschen</RpgButton>
      </template>
    </RpgDialog>`,
};

// Right side in the view of objects: name, values and logic of the chosen placed object.
import { computed, shallowRef } from '../vendor/vue.esm-browser.prod.js';
import { valueOf } from '../domain/thing.js';
import { RpgButton, RpgDialog, TilePicture, signOfCell } from './base.js';
import { LogicEditor } from './logic-editor.js';
import { blocksLossText } from './texts.js';
import { PropertyValue } from './thing-settings.js';
import { useWorldEditor } from './world-state.js';

export const PlacedSettings = {
  components: { LogicEditor, PropertyValue, RpgButton, RpgDialog, TilePicture },
  setup() {
    const editor = useWorldEditor();
    const sign = computed(() => signOfCell(editor.placedThing?.picture, editor.tilesets, 48));
    /** Asks before the own logic is dropped. */
    const isAsking = shallowRef(false);
    function rename(event) {
      editor.renamePlaced(event.target.value);
      event.target.value = editor.placed.name;
    }
    return { editor, sign, isAsking, rename, valueOf, blocksLossText };
  },
  template: `
    <aside class="panel side scrolls">
      <template v-if="editor.placed">
        <div class="row">
          <span class="object-picture"><TilePicture v-if="sign" v-bind="sign" :palette="editor.palette"/></span>
          <input :key="editor.placed.id" class="field placed-name" :value="editor.placed.name" maxlength="60" autocomplete="off" aria-label="Name"
            @change="rename" @keydown.enter="$event.target.blur()">
        </div>
        <section>
          <h3>Eigenschaften</h3>
          <p v-if="!editor.placedThing.properties.length" class="muted start-note">Keine eigenen</p>
          <div v-for="property in editor.placedThing.properties" :key="property.id" class="property"><span>{{ property.name }}</span>
            <PropertyValue :value="valueOf(editor.placed, property)" :label="property.name" @choose="(value) => editor.setValue(property.id, value)"/></div>
        </section>
        <section>
          <h3 class="logic-title">Logik</h3>
          <LogicEditor :key="editor.placed.id"/>
        </section>
        <div v-if="editor.placed.rules">
          <p class="muted">Eigene Logik, gilt nur für dieses Objekt.</p>
          <RpgButton class="picture-button" @click="isAsking = true">Zurück zur Vorlage</RpgButton>
        </div>
        <p v-else class="muted">Logik der Vorlage. Sobald du hier etwas änderst, bekommt dieses Objekt seine eigene.</p>
      </template>
      <section v-else>
        <h3>Objekte</h3>
        <p class="muted start-note">{{ editor.world.placed.length ? 'Klicke in der Welt auf ein Objekt, dann stehen hier seine Eigenschaften und seine Logik.' : 'Wähle unten ein Objekt und klicke in die Welt, um es zu setzen.' }}</p>
      </section>
    </aside>

    <RpgDialog v-if="isAsking && editor.placed" title="Zurück zur Vorlage?" @close="isAsking = false">
      <p>„{{ editor.placed.name }}“ verliert seine eigene Logik und folgt wieder der von „{{ editor.placedThing.name }}“.</p>
      <template #buttons>
        <RpgButton @click="isAsking = false">Abbrechen</RpgButton>
        <RpgButton gold @click="isAsking = false; editor.dropRules()">Zurück zur Vorlage</RpgButton>
      </template>
    </RpgDialog>
    <RpgDialog v-if="editor.removal" title="Objekt entfernen?" @close="editor.removal = null">
      <p>„{{ editor.removal.placed.name }}“ wird aus der Welt entfernt<template v-if="editor.removal.placed.rules">, mit seiner eigenen Logik</template>.</p>
      <p v-if="editor.removal.blocks">{{ blocksLossText(editor.removal.blocks, 'Ziel') }}</p>
      <template #buttons>
        <RpgButton @click="editor.removal = null">Abbrechen</RpgButton>
        <RpgButton gold @click="editor.remove(editor.removal)">Entfernen</RpgButton>
      </template>
    </RpgDialog>`,
};

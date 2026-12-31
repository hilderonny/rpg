// Right side in the view of objects: name, values and logic of the chosen object or character.
import { computed, shallowRef } from '../vendor/vue.esm-browser.prod.js';
import { isActor } from '../domain/game.js';
import { fixedProperties, valueOf } from '../domain/template.js';
import { RpgButton, RpgDialog, TilePicture, signOfTemplate } from './base.js';
import { LogicEditor } from './logic-editor.js';
import { FIXED_NAMES } from './logic-slots.js';
import { PropertyValue } from './property-list.js';
import { blocksLossText } from './texts.js';
import { useWorldEditor } from './world-state.js';

export const PlacedSettings = {
  components: { LogicEditor, PropertyValue, RpgButton, RpgDialog, TilePicture },
  setup() {
    const editor = useWorldEditor();
    const sign = computed(() => signOfTemplate(editor.placedTemplate, editor.tilesets, 48));
    /** Is a character, not an object. */
    const isFigure = computed(() => Boolean(editor.placedTemplate && isActor(editor.placedTemplate)));
    const properties = computed(() => {
      const fixed = fixedProperties(editor.placedTemplate).map((property) => ({ ...property, name: FIXED_NAMES[property.id] }));
      return [...fixed, ...editor.placedTemplate.properties].filter(({ id }) => id !== 'look' || editor.placedTemplate.looks.length > 1);
    });
    /** For a menu; only looks have names that the user gives. */
    const optionsFor = (id) => (id === 'look' ? editor.placedTemplate.looks.map((look) => [look.id, look.name]) : undefined);
    const isRemovingFigure = computed(() => isActor(editor.templateOf(editor.removal.placed)));
    /** Asks before the own logic is dropped. */
    const isAsking = shallowRef(false);
    function rename(event) {
      editor.renamePlaced(event.target.value);
      event.target.value = editor.placed.name;
    }
    return { editor, sign, isFigure, properties, optionsFor, isRemovingFigure, isAsking, rename, valueOf, blocksLossText };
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
          <p v-if="!properties.length" class="muted start-note">Keine eigenen</p>
          <div v-for="property in properties" :key="property.id" class="property"><span>{{ property.name }}</span>
            <PropertyValue :value="valueOf(editor.placed, property)" :label="property.name" :options="optionsFor(property.id)" @choose="(value) => editor.setValue(property.id, value)"/></div>
        </section>
        <section>
          <h3 class="logic-title">Logik</h3>
          <LogicEditor :key="editor.placed.id"/>
        </section>
        <div v-if="editor.placed.rules">
          <p class="muted">Eigene Logik, gilt nur für {{ isFigure ? 'diese Figur' : 'dieses Objekt' }}.</p>
          <RpgButton class="picture-button" @click="isAsking = true">Zurück zur Vorlage</RpgButton>
        </div>
        <p v-else class="muted">Logik der Vorlage. Sobald du hier etwas änderst, bekommt {{ isFigure ? 'diese Figur ihre' : 'dieses Objekt seine' }} eigene.</p>
      </template>
      <section v-else>
        <h3>Objekte und Figuren</h3>
        <p class="muted start-note">{{ editor.world.placed.length ? 'Klicke in der Welt auf ein Objekt oder eine Figur, dann stehen hier Eigenschaften und Logik.' : 'Wähle unten ein Objekt oder eine Figur und klicke in die Welt.' }}</p>
      </section>
    </aside>

    <RpgDialog v-if="isAsking && editor.placed" title="Zurück zur Vorlage?" @close="isAsking = false">
      <p>„{{ editor.placed.name }}“ verliert die eigene Logik und folgt wieder der von „{{ editor.placedTemplate.name }}“.</p>
      <template #buttons>
        <RpgButton @click="isAsking = false">Abbrechen</RpgButton>
        <RpgButton gold @click="isAsking = false; editor.dropRules()">Zurück zur Vorlage</RpgButton>
      </template>
    </RpgDialog>
    <RpgDialog v-if="editor.removal" :title="isRemovingFigure ? 'Figur entfernen?' : 'Objekt entfernen?'" @close="editor.removal = null">
      <p>„{{ editor.removal.placed.name }}“ wird aus der Welt entfernt<template v-if="editor.removal.placed.rules">, mit der eigenen Logik</template>.</p>
      <p v-if="editor.removal.blocks">{{ blocksLossText(editor.removal.blocks, 'Ziel') }}</p>
      <template #buttons>
        <RpgButton @click="editor.removal = null">Abbrechen</RpgButton>
        <RpgButton gold @click="editor.remove(editor.removal)">Entfernen</RpgButton>
      </template>
    </RpgDialog>`,
};

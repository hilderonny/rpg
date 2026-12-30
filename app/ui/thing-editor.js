// The editor of objects: puts its parts together. State: thing-state.js, logic-state.js
import { computed, provide, shallowRef, watch } from '../vendor/vue.esm-browser.prod.js';
import { NameDialog, RpgButton } from './base.js';
import { BlockSupply, LogicEditor, useSupplyHint } from './logic-editor.js';
import { LOGIC } from './logic-state.js';
import { ThingList } from './thing-list.js';
import { ThingSettings } from './thing-settings.js';
import { THING_EDITOR, createThingEditor } from './thing-state.js';
import { useWorkspace } from './workspace.js';

/** Emits: tilesets (the user wants to go to the tileset editor) */
export const ThingEditor = {
  components: { BlockSupply, LogicEditor, NameDialog, RpgButton, ThingList, ThingSettings },
  props: { active: Boolean },
  emits: ['tilesets'],
  setup(props) {
    const editor = createThingEditor(useWorkspace());
    provide(THING_EDITOR, editor);
    provide(LOGIC, editor.logic);
    watch(() => props.active, (isActive) => !isActive && editor.logic.cancel());
    const creating = shallowRef(false);
    const hint = useSupplyHint(editor.logic, 'In die Logik ziehen. Hierher zurückziehen löscht.');
    return { editor, creating, hint, name: computed(() => editor.thing.name) };
  },
  template: `
    <div v-if="editor.thing" class="editor world-editor thing-editor">
      <ThingList/>
      <section class="bench" aria-label="Logik">
        <div class="panel logic-panel scrolls">
          <h3>Logik</h3>
          <p class="muted">Gilt für jedes gesetzte Objekt „{{ name }}“, solange du dort nichts Eigenes baust.</p>
          <LogicEditor :key="editor.thing.id"/>
        </div>
      </section>
      <section class="panel strip" aria-label="Blöcke" data-supply>
        <div class="row strip-head"><h3>Blöcke</h3><span class="space"></span><span class="muted">{{ hint }}</span></div>
        <BlockSupply/>
      </section>
      <ThingSettings/>
    </div>
    <div v-else-if="editor.tilesets.length" class="panel first">
      <h2>Was gibt es zu entdecken?</h2>
      <p>Eine Tür, ein Hebel, eine Truhe: Ein Objekt hat ein Bild, Eigenschaften und eine Logik. Du baust es einmal und setzt es beliebig oft in deine Welten.</p>
      <RpgButton gold @click="creating = true">Neues Objekt</RpgButton>
    </div>
    <div v-else class="panel first">
      <h2>Zuerst brauchst du Farbe und Tiles</h2>
      <p>Objekte entstehen aus Tiles. Male in einem Tileset für Welten zum Beispiel eine Tür, dann geht es hier weiter.</p>
      <RpgButton gold @click="$emit('tilesets')">Zu den Tilesets</RpgButton>
    </div>
    <NameDialog v-if="creating" title="Neues Objekt" action="Anlegen" @close="creating = false"
      @done="(name) => { creating = false; editor.newThing(name); }"/>`,
};

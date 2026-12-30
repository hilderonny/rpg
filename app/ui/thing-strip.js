// Below the map in the view of objects: the objects or characters to place, or the blocks for the logic of the chosen one.
import { computed } from '../vendor/vue.esm-browser.prod.js';
import { RpgButton, TilePicture, signOfTemplate } from './base.js';
import { BlockSupply, useSupplyHint } from './logic-editor.js';
import { NOTHING, useWorldEditor } from './world-state.js';

const TABS = [['things', 'Objekte'], ['actors', 'Figuren'], ['blocks', 'Blöcke']];

/** Emits: things, actors (the user wants to go to that editor) */
export const ThingStrip = {
  components: { BlockSupply, RpgButton, TilePicture },
  emits: ['things', 'actors'],
  setup() {
    const editor = useWorldEditor();
    const hint = useSupplyHint(editor.logic, '');
    const note = computed(() => {
      if (hint.value) return hint.value;
      if (editor.tab === 'blocks') return editor.placed ? 'In die Logik ziehen' : 'Wähle zuerst etwas in der Welt';
      if (!editor.placeable.length) return '';
      if (!editor.isRemoving) return 'Anklicken und in die Welt setzen';
      return editor.tab === 'actors' ? 'Klicke in der Welt auf eine Figur' : 'Klicke in der Welt auf ein Objekt';
    });
    const entries = computed(() => editor.placeable.map((template) => ({ template, sign: signOfTemplate(template, editor.tilesets, 48) })));
    return { editor, note, entries, NOTHING, TABS };
  },
  template: `
    <section class="panel strip" aria-label="Objekte, Figuren und Blöcke" data-supply>
      <div class="row strip-head">
        <RpgButton v-for="[tab, name] in TABS" :key="tab" :gold="editor.tab === tab" :aria-pressed="editor.tab === tab" @click="editor.tab = tab">{{ name }}</RpgButton>
        <span class="space"></span>
        <span class="muted">{{ note }}</span>
      </div>
      <BlockSupply v-if="editor.tab === 'blocks'"/>
      <div v-else-if="entries.length" class="objects">
        <button type="button" class="object" :class="{ on: editor.isRemoving }" :aria-pressed="editor.isRemoving" @click="editor.chooseTemplate(NOTHING)">
          <span class="object-picture nothing">Leer</span>Entfernen</button>
        <button v-for="{ template, sign } in entries" :key="template.id" type="button" class="object" :title="template.name"
          :class="{ on: template.id === editor.placing?.id }" :aria-pressed="template.id === editor.placing?.id" @click="editor.chooseTemplate(template.id)">
          <span class="object-picture"><TilePicture v-if="sign" v-bind="sign" :palette="editor.palette"/></span><span class="object-name">{{ template.name }}</span></button>
      </div>
      <div v-else-if="editor.tab === 'actors'" class="no-tiles">
        <p>Lege zuerst unter „Figuren“ eine weitere Figur an.</p>
        <p><RpgButton gold @click="$emit('actors')">Zu den Figuren</RpgButton></p>
      </div>
      <div v-else class="no-tiles">
        <p>Es gibt noch keine Objekte. Baue zum Beispiel eine Tür oder einen Hebel.</p>
        <p><RpgButton gold @click="$emit('things')">Zu den Objekten</RpgButton></p>
      </div>
    </section>`,
};

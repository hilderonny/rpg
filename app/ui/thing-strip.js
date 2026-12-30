// Below the map in the view of objects: the objects to place, or the blocks for the logic of the chosen one.
import { computed } from '../vendor/vue.esm-browser.prod.js';
import { RpgButton, TilePicture, signOfCell } from './base.js';
import { BlockSupply, useSupplyHint } from './logic-editor.js';
import { NOTHING, useWorldEditor } from './world-state.js';

/** Emits: things (the user wants to go to the editor of objects) */
export const ThingStrip = {
  components: { BlockSupply, RpgButton, TilePicture },
  emits: ['things'],
  setup() {
    const editor = useWorldEditor();
    const hint = useSupplyHint(editor.logic, '');
    const note = computed(() => {
      if (hint.value) return hint.value;
      if (editor.tab === 'blocks') return editor.placed ? 'In die Logik ziehen' : 'Wähle zuerst ein Objekt in der Welt';
      return editor.isRemoving ? 'Klicke in der Welt auf ein Objekt' : 'Anklicken und in die Welt setzen';
    });
    const entries = computed(() => editor.things.map((thing) => ({ thing, sign: signOfCell(thing.picture, editor.tilesets, 48) })));
    return { editor, note, entries, NOTHING };
  },
  template: `
    <section class="panel strip" aria-label="Objekte und Blöcke" data-supply>
      <div class="row strip-head">
        <RpgButton :gold="editor.tab === 'things'" :aria-pressed="editor.tab === 'things'" @click="editor.tab = 'things'">Objekte</RpgButton>
        <RpgButton :gold="editor.tab === 'blocks'" :aria-pressed="editor.tab === 'blocks'" @click="editor.tab = 'blocks'">Blöcke</RpgButton>
        <span class="space"></span>
        <span v-if="editor.things.length" class="muted">{{ note }}</span>
      </div>
      <BlockSupply v-if="editor.tab === 'blocks'"/>
      <div v-else-if="entries.length" class="objects">
        <button type="button" class="object" :class="{ on: editor.isRemoving }" :aria-pressed="editor.isRemoving" @click="editor.chooseThing(NOTHING)">
          <span class="object-picture nothing">Leer</span>Entfernen</button>
        <button v-for="{ thing, sign } in entries" :key="thing.id" type="button" class="object" :title="thing.name"
          :class="{ on: thing.id === editor.thingBrush?.id }" :aria-pressed="thing.id === editor.thingBrush?.id" @click="editor.chooseThing(thing.id)">
          <span class="object-picture"><TilePicture v-if="sign" v-bind="sign" :palette="editor.palette"/></span><span class="object-name">{{ thing.name }}</span></button>
      </div>
      <div v-else class="no-tiles">
        <p>Es gibt noch keine Objekte. Baue zum Beispiel eine Tür oder einen Hebel.</p>
        <p><RpgButton gold @click="$emit('things')">Zu den Objekten</RpgButton></p>
      </div>
    </section>`,
};

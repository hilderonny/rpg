// The area "Gegenstände": list, picture and text with a preview, what an item grants. State: item-state.js
import { computed, provide, shallowRef } from '../vendor/vue.esm-browser.prod.js';
import { textOf } from '../domain/item.js';
import { MAX_ITEM_COUNT, MAX_TEXT, linesOf } from '../domain/logic.js';
import { MoreMenu, NameDialog, RpgButton, RpgDialog, TilePicture, signOfCell } from './base.js';
import { PixelIcon } from './icons.js';
import { ITEM_EDITOR, createItemEditor, useItemEditor } from './item-state.js';
import { SlotNumber } from './logic-slots.js';
import { useSorting } from './sorting.js';
import { SpeechBox } from './speech-box.js';
import { blocksLossText } from './texts.js';
import { TileStrip } from './tile-strip.js';
import { useWorkspace } from './workspace.js';

const LINES = ['Zeile 1', 'Zeile 2'];

/** Left side: the items in the order of the bag. */
const ItemList = {
  components: { MoreMenu, NameDialog, PixelIcon, RpgButton, RpgDialog, TilePicture },
  setup() {
    const editor = useItemEditor();
    /** The open dialog: { kind: 'new' | 'rename' | 'delete', item?, uses? } */
    const dialog = shallowRef(null);
    const close = () => (dialog.value = null);
    const menuOf = (item) => [
      ['Umbenennen', () => (dialog.value = { kind: 'rename', item })],
      ['Duplizieren', () => editor.copyItem(item.id)],
      ['Löschen', () => (dialog.value = { kind: 'delete', item, uses: editor.usesOfItem(item.id) })],
    ];
    const entries = computed(() => editor.items.map((item) => ({ item, sign: signOfCell(item.picture, editor.tilesets) })));
    return { editor, dialog, close, menuOf, entries, blocksLossText, ...useSorting(editor.sortItem, 'y') };
  },
  template: `
    <nav class="panel tilesets" aria-label="Gegenstände">
      <h3>Gegenstände</h3>
      <div @dragover="drag && $event.preventDefault()" @drop="onDrop">
        <div v-for="({ item, sign }, index) in entries" :key="item.id" class="entry layer" draggable="true"
          :class="{ on: item.id === editor.item.id, ...gapAt(index, entries.length) }"
          @dragstart="onStart($event, item.id)" @dragover="onOver($event, index)" @dragend="drag = null">
          <button type="button" class="entry-button" :aria-current="item.id === editor.item.id" :title="item.name" @click="editor.chooseItem(item.id)">
            <span class="sign"><TilePicture v-if="sign" v-bind="sign" :palette="editor.palette"/></span>
            <span class="entry-name">{{ item.name }}</span>
          </button>
          <MoreMenu v-if="item.id === editor.item.id" dots :entries="menuOf(item)" :label="'Mehr zu ' + item.name"/>
        </div>
      </div>
      <RpgButton @click="dialog = { kind: 'new' }"><PixelIcon name="plus"/>Neuer Gegenstand</RpgButton>
      <p class="muted layer-note">In dieser Reihenfolge stehen sie in der Tasche. Ziehen sortiert.</p>
    </nav>

    <NameDialog v-if="dialog?.kind === 'new'" title="Neuer Gegenstand" action="Anlegen"
      @close="close" @done="(name) => { close(); editor.newItem(name); }"/>
    <NameDialog v-if="dialog?.kind === 'rename'" title="Gegenstand umbenennen" action="Übernehmen" :start="dialog.item.name"
      @close="close" @done="(name) => { editor.renameItem(dialog.item.id, name); close(); }"/>
    <RpgDialog v-if="dialog?.kind === 'delete'" title="Gegenstand löschen?" @close="close">
      <p>„{{ dialog.item.name }}“ wird gelöscht. Die Tiles bleiben.</p>
      <p v-if="dialog.uses">{{ blocksLossText(dialog.uses, 'Gegenstand') }}</p>
      <template #buttons>
        <RpgButton @click="close">Abbrechen</RpgButton>
        <RpgButton gold @click="editor.deleteItem(dialog.item.id); close()">Löschen</RpgButton>
      </template>
    </RpgDialog>`,
};

/** Emits: tilesets (the user wants to go to the tileset editor) */
export const ItemEditor = {
  components: { ItemList, NameDialog, RpgButton, SlotNumber, SpeechBox, TilePicture, TileStrip },
  emits: ['tilesets'],
  setup() {
    const editor = createItemEditor(useWorkspace());
    provide(ITEM_EDITOR, editor);
    const creating = shallowRef(false);
    const picture = computed(() => signOfCell(editor.item.picture, editor.tilesets, 128));
    const lines = computed(() => linesOf(editor.item.text));
    const shownText = computed(() => textOf(editor.item));
    const speech = computed(() => ({ text: shownText.value, answers: [] }));
    function rename(event) {
      editor.edit({ name: event.target.value });
      event.target.value = editor.item.name;
    }
    return { editor, creating, picture, lines, speech, rename, LINES, MAX_TEXT, MAX_ITEM_COUNT };
  },
  template: `
    <div v-if="editor.item" class="editor world-editor item-editor">
      <ItemList/>
      <section class="panel item-panel" aria-label="Gegenstand" :key="editor.item.id">
        <div class="item-head">
          <span class="item-picture"><TilePicture v-if="picture" v-bind="picture" :palette="editor.palette"/><span v-else class="muted">Noch ohne Bild</span></span>
          <label><h3>Name</h3>
            <input class="field" :value="editor.item.name" maxlength="60" autocomplete="off" @change="rename" @keydown.enter="$event.target.blur()"></label>
        </div>
        <div>
          <h3>Beschreibung</h3>
          <input v-for="(line, at) in lines" :key="at" class="field" :value="line" :maxlength="MAX_TEXT" :placeholder="LINES[at]" :aria-label="LINES[at]" autocomplete="off"
            @input="editor.write(at, $event.target.value)">
        </div>
        <div>
          <h3>So steht es in der Tasche</h3>
          <div class="item-preview"><SpeechBox :game="editor.game" :speech="speech" inert/></div>
        </div>
      </section>
      <TileStrip :tilesets="editor.tilesets" :tileset="editor.tileset" :palette="editor.palette" :index="editor.tileIndex" :count="1" hint="Bild anklicken"
        :is-empty="!editor.item.picture" empty-title="Ohne Bild" @tileset="editor.chooseTileset" @tile="editor.chooseTile" @empty="editor.clearPicture">
        <h3>Hier fehlt ein Tileset für Welten</h3>
        <p>Male darin ein Bild, dann geht es hier weiter.</p>
        <p><RpgButton gold @click="$emit('tilesets')">Zu den Tilesets</RpgButton></p>
      </TileStrip>
      <aside class="panel side">
        <section class="grants">
          <h3>Eigenschaften der Spielfigur</h3>
          <label v-for="{ id, name } in editor.grantable" :key="id" class="row check">
            <input type="checkbox" :checked="editor.item.grants.includes(id)" @change="editor.toggle(id)"><span>{{ name }}</span></label>
          <p v-if="editor.grantable.length" class="muted">Angehakte sind „ja“, solange der Gegenstand in der Tasche ist. Neue legst du wie bisher bei der Spielfigur im Bereich „Figuren“ an.</p>
          <p v-else class="muted">Lege bei der Spielfigur eine Ja/Nein-Eigenschaft an.</p>
        </section>
        <section>
          <h3>Am Anfang</h3>
          <div class="property"><span>Anzahl in der Tasche</span>
            <SlotNumber :value="editor.item.initial" :min="0" :max="MAX_ITEM_COUNT" label="Anzahl in der Tasche" @choose="(initial) => editor.edit({ initial })"/></div>
          <p class="muted property-note">Praktisch zum Testen: 1 eintragen und sofort ausprobieren.</p>
        </section>
      </aside>
    </div>
    <div v-else class="panel first">
      <h2>Was kommt in die Tasche?</h2>
      <p>Ein Schlüssel, eine Laterne, ein Brief: Ein Gegenstand hat ein Bild und einen Text. Blöcke geben und nehmen ihn, und solange er da ist, kann er Eigenschaften der Spielfigur auf „ja“ setzen.</p>
      <RpgButton gold @click="creating = true">Neuer Gegenstand</RpgButton>
    </div>
    <NameDialog v-if="creating" title="Neuer Gegenstand" action="Anlegen" @close="creating = false"
      @done="(name) => { creating = false; editor.newItem(name); }"/>`,
};

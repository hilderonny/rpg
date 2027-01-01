// The area "Design": frame, colours and font of the dialogues, and the buttons on the screen, with a preview. Mechanisms: docs/architecture/design.md
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watchEffect } from '../vendor/vue.esm-browser.prod.js';
import { BUTTONS, FRAME_TILE, clearFrame, editDesign, fitsFrame, hasFrame, setButtonTile, setFrameTile } from '../domain/design.js';
import { colorText } from '../domain/palette.js';
import { RpgButton, RpgDialog, TilePicture } from './base.js';
import { drawPreview } from './game-scene.js';
import { PixelIcon } from './icons.js';
import { PaletteGrid } from './palette-grid.js';
import { SpeechBox } from './speech-box.js';
import { TileStrip } from './tile-strip.js';
import { BagButton, SIGNS, TouchCross, TouchSpeak, tileOfDesign } from './touch-buttons.js';
import { useWorkspace } from './workspace.js';

const FIELD_NAMES = [
  'Ecke oben links', 'Kante oben', 'Ecke oben rechts', 'Kante links', 'Mitte', 'Kante rechts', 'Ecke unten links', 'Kante unten', 'Ecke unten rechts',
];
/** As BUTTONS. */
const BUTTON_NAMES = ['Hoch', 'Links', 'Rechts', 'Runter', 'A', 'Tasche'];
const FONT_NAMES = [['round', 'Rund'], ['pixel', 'Pixel']];
/** Colours: field of the design, name, standard as in styles.css. */
const COLORS = [['textSlot', 'Schrift', 'var(--ink)'], ['markSlot', 'Hervorhebung', 'var(--gold)']];
const SPEECH = Object.freeze({
  text: 'Dorfälteste: Hilfst du mir,\nmeine Truhe zu finden?', answers: [{ id: 'ja', text: 'Ja, gern' }, { id: 'nein', text: 'Nein' }],
});

/** The game with a question or the buttons. */
const DesignPreview = {
  components: { BagButton, SpeechBox, TouchCross, TouchSpeak },
  props: { game: { type: Object, required: true }, hasButtons: Boolean },
  setup(props) {
    const canvas = ref(null);
    /** On the screen. */
    const room = ref({ width: 0, height: 0 });
    const observer = new ResizeObserver(() => {
      const { clientWidth: width, clientHeight: height } = canvas.value;
      room.value = { width, height };
    });
    onMounted(() => {
      observer.observe(canvas.value);
      watchEffect(() => room.value.width && room.value.height && drawPreview(canvas.value, props.game, room.value));
    });
    onBeforeUnmount(() => observer.disconnect());
    return { canvas, SPEECH };
  },
  template: `
    <div class="design-view" role="img" :aria-label="hasButtons ? 'Vorschau der Tasten' : 'Vorschau eines Dialogs'">
      <canvas ref="canvas"></canvas>
      <template v-if="hasButtons">
        <div class="game-buttons" inert><BagButton :game="game"/></div>
        <TouchCross :game="game" inert/>
        <TouchSpeak :game="game" inert/>
      </template>
      <SpeechBox v-else :game="game" :speech="SPEECH" inert/>
    </div>`,
};

/** Emits: tilesets (the user wants to go to the tileset editor) */
export const DesignEditor = {
  components: { DesignPreview, PaletteGrid, PixelIcon, RpgButton, RpgDialog, TilePicture, TileStrip },
  emits: ['tilesets'],
  setup() {
    const workspace = useWorkspace();
    const game = computed(() => workspace.game);
    const design = computed(() => game.value.design);
    const tilesets = computed(() => game.value.tilesets.filter(fitsFrame));

    /** Shown are the buttons, else the dialogues. */
    const hasButtons = ref(false);
    /** Of the frame, or of BUTTONS. */
    const field = ref(0);
    /** What the fields show, null: empty. */
    const shown = computed(() =>
      (hasButtons.value ? BUTTONS.map((name) => design.value.buttons[name]) : design.value.frame).map((tile) => tileOfDesign(game.value, tile)),
    );
    /** Opened by hand or with a tile; an empty field leaves it open. */
    const tilesetId = ref('');
    const tileset = computed(
      () => tilesets.value.find(({ id }) => id === tilesetId.value) ?? shown.value[field.value]?.tileset ?? shown.value.find(Boolean)?.tileset ?? tilesets.value[0],
    );
    const index = computed(() => (shown.value[field.value]?.tileset.id === tileset.value?.id ? (shown.value[field.value]?.index ?? -1) : -1));

    function show(buttons) {
      if (buttons === hasButtons.value) return;
      hasButtons.value = buttons;
      tilesetId.value = ''; // that of the other fields
      field.value = 0;
    }
    /** @param {number} at @param {import('../domain/game.js').FrameTile|null} tile */
    const put = (at, tile) => workspace.change((now) => (hasButtons.value ? setButtonTile(now, BUTTONS[at], tile) : setFrameTile(now, at, tile)));
    function chooseField(at) {
      tilesetId.value = shown.value[at]?.tileset.id ?? tileset.value?.id ?? '';
      field.value = at;
    }
    function chooseTile(tileId) {
      const [at, chosen] = [field.value, tileset.value.id];
      put(at, { tilesetId: chosen, tileId });
      // Nine clicks make a frame, six all buttons
      tilesetId.value = chosen;
      if (at < shown.value.length - 1) chooseField(at + 1);
    }
    function emptyField() {
      const at = field.value;
      tilesetId.value = tileset.value.id;
      if (shown.value[at]) put(at, null);
    }
    /** Its tiles stay in view, to begin anew. */
    function clear() {
      tilesetId.value = tileset.value?.id ?? '';
      workspace.change(clearFrame);
    }
    function edit(fields) {
      const isSame = Object.entries(fields).every(([key, value]) => design.value[key] === value);
      if (!isSame) workspace.change((now) => editDesign(now, fields));
    }

    /** Entry of COLORS whose dialog is open. */
    const coloring = shallowRef(null);
    function chooseColor(slot) {
      edit({ [coloring.value[0]]: slot });
      coloring.value = null;
    }
    return {
      hasButtons, show, game, design, tilesets, tileset, tilesetId, field, shown, index, chooseField, chooseTile, emptyField, edit, coloring, chooseColor,
      hasFrame: computed(() => hasFrame(design.value)), clear,
      colorOf: ([key, , standard]) => (design.value[key] === null ? standard : game.value.palette[design.value[key]]),
      colorName: ([key]) => (design.value[key] === null ? 'Standard' : colorText(game.value.palette[design.value[key]])),
      FIELD_NAMES, BUTTONS, BUTTON_NAMES, SIGNS, FONT_NAMES, COLORS, FRAME_TILE,
    };
  },
  template: `
    <div class="editor design-editor" :class="{ 'with-buttons': hasButtons }">
      <section class="panel frame-panel" :aria-label="hasButtons ? 'Tasten' : 'Rahmen'">
        <div class="design-parts">
          <RpgButton :gold="!hasButtons" :aria-pressed="!hasButtons" @click="show(false)">Dialoge</RpgButton>
          <RpgButton :gold="hasButtons" :aria-pressed="hasButtons" @click="show(true)">Tasten</RpgButton>
        </div>
        <template v-if="hasButtons">
          <div class="button-fields">
            <button v-for="(name, at) in BUTTONS" :key="name" type="button" class="frame-field" :class="['key-' + name, { on: at === field }]"
              :title="BUTTON_NAMES[at]" :aria-label="BUTTON_NAMES[at] + (shown[at] ? '' : ', leer')" :aria-pressed="at === field" @click="chooseField(at)">
              <TilePicture v-if="shown[at]" :pixels="shown[at].pixels" :width="FRAME_TILE" :height="FRAME_TILE" :palette="game.palette" :scale="4.5"/>
              <PixelIcon v-else-if="name === 'bag'" name="bag"/>
              <template v-else>{{ SIGNS[name] }}</template>
            </button>
          </div>
          <p class="muted">Taste anklicken, dann unten ein Tile wählen. Leer: das normale Aussehen.</p>
        </template>
        <template v-else>
          <h3>Rahmen</h3>
          <div class="nine">
            <button v-for="(name, at) in FIELD_NAMES" :key="at" type="button" class="frame-field" :class="{ on: at === field }"
              :title="name" :aria-label="name + (shown[at] ? '' : ', leer')" :aria-pressed="at === field" @click="chooseField(at)">
              <TilePicture v-if="shown[at]" :pixels="shown[at].pixels" :width="FRAME_TILE" :height="FRAME_TILE" :palette="game.palette" :scale="5"/>
            </button>
          </div>
          <p class="muted">Feld anklicken, dann unten ein Tile wählen. Ecken bleiben, Kanten und Mitte wiederholen sich.</p>
          <RpgButton :disabled="!hasFrame" title="Alle neun Felder leeren" @click="clear">Standardrahmen</RpgButton>
        </template>
      </section>
      <DesignPreview :game="game" :has-buttons="hasButtons"/>
      <aside v-if="!hasButtons" class="panel side" aria-label="Farben und Schriftart">
        <section>
          <h3>Farben</h3>
          <button v-for="entry in COLORS" :key="entry[0]" type="button" class="design-color" @click="coloring = entry">
            <span>{{ entry[1] }}<br><span class="muted">{{ colorName(entry) }}</span></span>
            <span class="swatch checked" :style="{ '--color': colorOf(entry) }"></span>
          </button>
          <p class="muted">Aus der Palette des Spiels. Die Hervorhebung zeigt die gewählte Antwort.</p>
        </section>
        <section>
          <h3>Schriftart</h3>
          <div class="fonts">
            <button v-for="[font, name] in FONT_NAMES" :key="font" type="button" :class="[font, { on: design.font === font }]"
              :aria-pressed="design.font === font" @click="edit({ font })">{{ name }}</button>
          </div>
        </section>
      </aside>
      <TileStrip :tilesets="tilesets" :tileset="tileset" :palette="game.palette" :index="index" :count="1"
        :is-empty="!shown[field]" empty-title="Das Feld leeren" @tileset="tilesetId = $event" @tile="chooseTile" @empty="emptyField">
        <h3>Hier fehlt ein Tileset mit 16 × 16 Pixeln</h3>
        <p>Male in einem Tileset für Welten {{ hasButtons ? 'deine Tasten' : 'Ecken, Kanten und Mitte' }}, dann geht es hier weiter.</p>
        <p><RpgButton gold @click="$emit('tilesets')">Zu den Tilesets</RpgButton></p>
      </TileStrip>
    </div>
    <RpgDialog v-if="coloring" :title="coloring[1]" @close="coloring = null">
      <PaletteGrid :palette="game.palette" :chosen="design[coloring[0]]" @choose="chooseColor"/>
      <template #buttons>
        <RpgButton @click="coloring = null">Abbrechen</RpgButton>
        <RpgButton :gold="design[coloring[0]] === null" @click="chooseColor(null)">Standard</RpgButton>
      </template>
    </RpgDialog>`,
};

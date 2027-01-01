// The area "Klänge": list of sounds and songs, settings of the chosen one, presets. State: sound-state.js
import { computed, onBeforeUnmount, onMounted, provide, ref, shallowRef, watch } from '../vendor/vue.esm-browser.prod.js';
import { isBass, isDrum } from '../domain/midi.js';
import { LIMITS, PRESETS, isSameRecipe, randomRecipe } from '../domain/sound.js';
import { MoreMenu, NameDialog, RpgButton, RpgDialog } from './base.js';
import { PixelIcon } from './icons.js';
import { useSorting } from './sorting.js';
import { SOUND_EDITOR, createSoundEditor, useSoundEditor } from './sound-state.js';
import { peaksOf, scoreOf, tryOut } from './synth.js';
import { blocksLossText, namesText } from './texts.js';
import { useWorkspace } from './workspace.js';

const WORDS = { sounds: { title: 'Geräusche', one: 'Geräusch', icon: 'sound' }, songs: { title: 'Musik', one: 'Musik', icon: 'music' } };
const COLORS = { melody: ['#ffc64a', '#7fd0ff', '#d79bff', '#ffa3c4'], bass: '#ef6b5c', drum: '#8fe08a', head: '#ffffff', outside: '#262a52c8' };
/** Of the pictures: at the sides in points, a bar in canvas pixels. */
const MARGIN = 16;
const BAR = 12;
const EDGES = { from: 'Anfang des Bereichs', to: 'Ende des Bereichs' };

/** @param {number} seconds */
const timeText = (seconds) => `${Math.floor(Math.round(seconds) / 60)}:${String(Math.round(seconds) % 60).padStart(2, '0')}`;

const SoundList = {
  components: { MoreMenu, PixelIcon },
  props: { kind: { type: String, required: true } },
  emits: ['rename', 'delete'],
  setup(props, { emit }) {
    const editor = useSoundEditor();
    const menuOf = (entry) => [
      ['Umbenennen', () => emit('rename', entry)], ['Duplizieren', () => editor.copy(props.kind, entry.id)], ['Löschen', () => emit('delete', entry)],
    ];
    return { editor, menuOf, WORDS, ...useSorting((id, gap) => editor.sort(props.kind, id, gap), 'y') };
  },
  template: `
    <h3>{{ WORDS[kind].title }}</h3>
    <div @dragover="drag && $event.preventDefault()" @drop="onDrop">
      <div v-for="(entry, index) in editor.lists[kind]" :key="entry.id" class="entry layer" draggable="true"
        :class="{ on: entry.id === editor.entry.id, ...gapAt(index, editor.lists[kind].length) }"
        @dragstart="onStart($event, entry.id)" @dragover="onOver($event, index)" @dragend="drag = null">
        <button type="button" class="entry-button" :aria-current="entry.id === editor.entry.id" :title="entry.name" @click="editor.choose(entry.id)">
          <span class="sign"><PixelIcon :name="WORDS[kind].icon" :active="entry.id === editor.entry.id"/></span><span class="entry-name">{{ entry.name }}</span>
        </button>
        <MoreMenu v-if="entry.id === editor.entry.id" dots :entries="menuOf(entry)" :label="'Mehr zu ' + entry.name"/>
      </div>
    </div>`,
};

/** How a sound runs, or the notes of a song with the place that is being heard and the edges of the part that is played. */
const SoundPicture = {
  setup() {
    const editor = useSoundEditor();
    const canvas = ref(null);
    let frame = 0;
    function clear() {
      const { clientWidth, clientHeight } = canvas.value;
      const size = { width: Math.round(clientWidth * devicePixelRatio), height: Math.round(clientHeight * devicePixelRatio) };
      Object.assign(canvas.value, size);
      return { context: canvas.value.getContext('2d'), ...size };
    }
    async function drawSound(sound) {
      const count = Math.max(1, Math.floor((canvas.value.clientWidth * devicePixelRatio - 2 * MARGIN) / BAR));
      const peaks = await peaksOf(sound, count);
      if (!canvas.value || editor.entry !== sound) return; // changed meanwhile
      const { context, height } = clear();
      context.fillStyle = COLORS.melody[0];
      peaks.forEach((peak, at) => {
        const size = Math.max(2, Math.min(1, peak / 0.5) * (height / 2 - MARGIN));
        context.fillRect(MARGIN + at * BAR, Math.round(height / 2 - size), BAR - 4, Math.round(2 * size));
      });
    }
    function drawSong(song) {
      const { context, width, height } = clear();
      const { notes, length } = scoreOf(song);
      const margin = MARGIN * devicePixelRatio;
      const scale = (width - 2 * margin) / length;
      const pitches = notes.filter((note) => !isDrum(note)).map(({ pitch }) => pitch);
      const [low, high] = [pitches.reduce((a, b) => Math.min(a, b), 127), pitches.reduce((a, b) => Math.max(a, b), 0)];
      for (const note of notes) {
        const drum = isDrum(note);
        context.fillStyle = drum ? COLORS.drum : isBass(note) ? COLORS.bass : COLORS.melody[note.channel % COLORS.melody.length];
        const y = drum ? height - 40 : height - 80 - ((note.pitch - low) / Math.max(1, high - low)) * (height - 120);
        context.fillRect(margin + note.at * scale, Math.round(y), drum ? 6 : Math.max(3, note.length * scale - 2), 14);
      }
      if (song.range) {
        const [from, to] = [song.range.from, song.range.to].map((time) => Math.round(margin + (time / 1000) * scale));
        context.fillStyle = COLORS.outside;
        context.fillRect(0, 0, from, height);
        context.fillRect(to, 0, width - to, height);
      }
      if (!editor.tune) return;
      context.fillStyle = COLORS.head;
      context.fillRect(margin + editor.tune.position() * scale, 0, 5, height);
    }
    function draw() {
      cancelAnimationFrame(frame);
      if (!canvas.value?.clientWidth) return; // hidden
      if (editor.kind === 'sounds') {
        drawSound(editor.entry);
        return;
      }
      drawSong(editor.entry);
      if (editor.tune) frame = requestAnimationFrame(draw);
    }
    const observer = new ResizeObserver(draw);
    onMounted(() => observer.observe(canvas.value));
    watch(() => [editor.entry, editor.tune], draw, { flush: 'post' });
    onBeforeUnmount(() => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    });

    /** Both edges with their place in the picture. */
    const edges = computed(() => {
      if (editor.kind !== 'songs') return [];
      const { length } = scoreOf(editor.entry);
      const { from, to } = editor.entry.range ?? { from: 0, to: length * 1000 };
      return Object.entries({ from, to }).map(([edge, time]) => {
        const share = Math.min(1, time / 1000 / length);
        return { edge, label: EDGES[edge], now: Math.round(time / 1000), max: Math.ceil(length), text: timeText(time / 1000), left: `calc(${MARGIN}px + ${share} * (100% - ${2 * MARGIN}px))` };
      });
    });
    /** Distance of the pointer from the edge that it holds. */
    let grip = 0;
    const placeOf = ({ clientX }) => {
      const { left, width } = canvas.value.getBoundingClientRect();
      return { x: clientX - left - MARGIN, scale: (width - 2 * MARGIN) / scoreOf(editor.entry).length };
    };
    function onDown(event, edge) {
      if (event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      const { x, scale } = placeOf(event);
      const { from, to } = editor.entry.range ?? { from: 0, to: scoreOf(editor.entry).length * 1000 };
      grip = x - ((edge === 'from' ? from : to) / 1000) * scale;
    }
    function onMove(event, edge) {
      if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
      const { x, scale } = placeOf(event);
      editor.moveEdge(edge, (x - grip) / scale, event.altKey);
    }
    return { canvas, editor, edges, onDown, onMove };
  },
  template: `
    <div class="sound-view">
      <canvas ref="canvas" class="sound-picture" aria-hidden="true"></canvas>
      <div v-for="{ edge, label, now, max, text, left } in edges" :key="edge" class="edge" :class="edge" :style="{ left }" role="slider" tabindex="0"
        :aria-label="label" :title="label + ' (ziehen, mit Alt frei)'" aria-valuemin="0" :aria-valuemax="max" :aria-valuenow="now" :aria-valuetext="text"
        @pointerdown="onDown($event, edge)" @pointermove="onMove($event, edge)" @keydown.left.prevent="editor.stepEdge(edge, -1)" @keydown.right.prevent="editor.stepEdge(edge, 1)"></div>
    </div>`,
};

const numberText = (value, digits) => value.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });
/** Name and hint of each slider. @type {Record<string, [string, (value: number) => string]>} */
const SETTINGS = {
  pitch: ['Tonhöhe', () => 'tief bis hoch'], length: ['Länge', (value) => `${numberText(value / 1000, 2)} Sekunden`], slide: ['Gleiten', () => 'fällt oder steigt'],
  noise: ['Rauschen', () => 'Ton oder Geräusch'], volume: ['Lautstärke', (value) => `${value} %`],
};

/** Props: active: the area is in view */
export const SoundEditor = {
  components: { NameDialog, PixelIcon, RpgButton, RpgDialog, SoundList, SoundPicture },
  props: { active: Boolean },
  setup(props) {
    const editor = createSoundEditor(useWorkspace());
    provide(SOUND_EDITOR, editor);
    watch(() => props.active, (isActive) => isActive || editor.stop());
    onBeforeUnmount(editor.stop);
    /** The open dialog: { kind: 'new' | 'rename' | 'delete', of?, entry?, uses? } */
    const dialog = shallowRef(null);
    const close = () => (dialog.value = null);

    const sliders = computed(() => (editor.kind === 'songs' ? ['volume'] : Object.keys(SETTINGS)).map((key) => {
      const { min, max } = LIMITS[key];
      const value = editor.entry[key];
      const [name, hint] = SETTINGS[key];
      return { key, name, min, max, value, step: key === 'length' ? 10 : 1, hint: hint(value), at: `${((value - min) / (max - min)) * 100}%` };
    }));
    const facts = computed(() => {
      const { midi, range } = editor.entry;
      const played = range ? `Im Spiel läuft ${timeText(range.from / 1000)} bis ${timeText(range.to / 1000)} in Schleife.` : 'Läuft im Spiel in Schleife.';
      return `${timeText(scoreOf(editor.entry).length)} Minuten, ${Math.max(1, Math.round(midi.length / 1000))} KB. ${played}`;
    });
    const preset = computed(() => PRESETS.find(({ recipe }) => isSameRecipe(recipe, editor.entry))?.name);
    function take(recipe) {
      editor.edit(recipe);
      tryOut(editor.entry);
    }
    function rename(event) {
      editor.edit({ name: event.target.value });
      event.target.value = editor.entry.name;
    }
    /** What is lost with it. */
    const loss = computed(() => {
      const { of, uses } = dialog.value ?? {};
      if (!uses) return [];
      return [uses.blocks && blocksLossText(uses.blocks, WORDS[of].one), uses.worlds.length && `In ${namesText(uses.worlds)} ist es danach still.`].filter(Boolean);
    });
    return {
      editor, dialog, close, sliders, facts, preset, take, rename, loss, PRESETS, WORDS,
      takeRandom: () => take(randomRecipe(Math.random)),
      heard: () => editor.kind === 'sounds' && tryOut(editor.entry),
      ask: (kind, of, entry) => (dialog.value = { kind, of, entry, uses: editor.usesOf(of, entry.id) }),
    };
  },
  template: `
    <div v-if="editor.entry" class="editor world-editor sound-editor" :class="{ 'with-song': editor.kind === 'songs' }">
      <nav class="panel tilesets" aria-label="Klänge">
        <SoundList kind="sounds" @rename="(entry) => ask('rename', 'sounds', entry)" @delete="(entry) => ask('delete', 'sounds', entry)"/>
        <RpgButton @click="dialog = { kind: 'new' }"><PixelIcon name="plus"/>Neues Geräusch</RpgButton>
        <SoundList kind="songs" @rename="(entry) => ask('rename', 'songs', entry)" @delete="(entry) => ask('delete', 'songs', entry)"/>
        <RpgButton @click="editor.importSong()"><PixelIcon name="plus"/>MIDI importieren</RpgButton>
      </nav>
      <section class="panel item-panel" :aria-label="WORDS[editor.kind].one" :key="editor.entry.id">
        <div class="item-head">
          <label><h3>Name</h3>
            <input class="field" :value="editor.entry.name" maxlength="60" autocomplete="off" @change="rename" @keydown.enter="$event.target.blur()"></label>
          <RpgButton gold @click="editor.listen()"><PixelIcon :name="editor.tune ? 'stop' : 'play'" active/>{{ editor.tune ? 'Anhalten' : 'Anhören' }}</RpgButton>
        </div>
        <SoundPicture/>
        <div class="sound-settings">
          <label v-for="{ key, name, min, max, step, value, hint, at } in sliders" :key="key"><span>{{ name }}</span>
            <input type="range" class="slider" :min="min" :max="max" :step="step" :value="value" :style="{ '--at': at }"
              @input="editor.edit({ [key]: Number($event.target.value) })" @change="heard"><span class="muted">{{ hint }}</span></label>
        </div>
        <template v-if="editor.kind === 'songs'">
          <p class="muted">{{ facts }}<br>Ziehe die gelben Griffe, um nur einen Teil zu spielen. Sie rasten auf den Schlägen ein, mit Alt nicht.</p>
          <RpgButton class="play-all" :disabled="!editor.entry.range" @click="editor.playAll()">Ganzes Stück</RpgButton>
        </template>
      </section>
      <section v-if="editor.kind === 'sounds'" class="panel presets" aria-label="Vorlagen">
        <div class="row"><h3>Vorlagen</h3><span class="muted">Anklicken ersetzt die Einstellungen</span></div>
        <div class="preset-row">
          <RpgButton v-for="{ name, recipe } in PRESETS" :key="name" :gold="name === preset" :aria-pressed="name === preset" @click="take(recipe)">{{ name }}</RpgButton>
          <RpgButton @click="takeRandom">Zufall</RpgButton>
        </div>
      </section>
    </div>
    <div v-else class="panel first">
      <h2>Wie klingt dein Spiel?</h2>
      <p>Ein Geräusch baust du aus Vorlagen und Reglern. Musik kommt als MIDI-Datei hinein und läuft in einer Welt oder nach einem Block. Beides braucht kaum Platz.</p>
      <div class="row">
        <RpgButton gold @click="dialog = { kind: 'new' }">Neues Geräusch</RpgButton>
        <RpgButton @click="editor.importSong()">MIDI importieren</RpgButton>
      </div>
    </div>
    <NameDialog v-if="dialog?.kind === 'new'" title="Neues Geräusch" action="Anlegen" @close="close" @done="(name) => { close(); editor.newSound(name); }"/>
    <NameDialog v-if="dialog?.kind === 'rename'" :title="WORDS[dialog.of].one + ' umbenennen'" action="Übernehmen" :start="dialog.entry.name"
      @close="close" @done="(name) => { editor.rename(dialog.of, dialog.entry.id, name); close(); }"/>
    <RpgDialog v-if="dialog?.kind === 'delete'" :title="WORDS[dialog.of].one + ' löschen?'" @close="close">
      <p>„{{ dialog.entry.name }}“ wird gelöscht.</p>
      <p v-for="text in loss" :key="text">{{ text }}</p>
      <template #buttons>
        <RpgButton @click="close">Abbrechen</RpgButton>
        <RpgButton gold @click="editor.remove(dialog.of, dialog.entry.id); close()">Löschen</RpgButton>
      </template>
    </RpgDialog>
    <RpgDialog v-if="editor.problem" title="Das hat nicht geklappt" @close="editor.problem = ''">
      <p>{{ editor.problem }}</p>
      <template #buttons><RpgButton gold @click="editor.problem = ''">Verstanden</RpgButton></template>
    </RpgDialog>`,
};

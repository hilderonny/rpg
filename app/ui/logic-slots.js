// The white fields inside the blocks.
import { computed, ref } from '../vendor/vue.esm-browser.prod.js';
import { MAX_ANSWER, MAX_ITEM_COUNT, MAX_MOVE, MAX_MOVE_TIME, MAX_NUMBER, MAX_TEXT, MAX_WAIT, MIN_MOVE_TIME, MIN_WAIT, NO_SONG, fixedIdsFor, itemOf, itemProperty, linesOf, typeFor, withLine } from '../domain/logic.js';
import { TilePicture } from './base.js';
import { PixelIcon } from './icons.js';
import { useLogic } from './logic-state.js';

const YES_NO = [[true, 'ja'], [false, 'nein']];
const EMPTY = '…';
/** @type {[import('../domain/game.js').Direction, string][]} */
export const DIRECTIONS = [['up', 'nach oben'], ['right', 'nach rechts'], ['down', 'nach unten'], ['left', 'nach links']];
const TO_PLAYER = ['toPlayer', 'zur Spielfigur'];
const AHEAD = ['ahead', 'in Blickrichtung'];
/** Of properties that are not made by the user. */
export const FIXED_NAMES = { picture: 'Bild', walkable: 'begehbar', facing: 'Blickrichtung', look: 'Aussehen', visible: 'sichtbar' };

/** A menu that is as wide as its choice: the real one lies invisibly on top. options: [value, text, group?][], those with a group stand together under its name. Emits: choose(value) */
export const SlotMenu = {
  components: { PixelIcon, TilePicture },
  props: {
    options: { type: Array, required: true }, value: { default: undefined }, label: { type: String, required: true },
    /** Shown if no option is chosen. */
    empty: { type: String, default: EMPTY },
    sign: { type: Object, default: null }, palette: { type: Array, default: () => [] }, /** Instead of a sign. */ icon: { type: String, default: '' },
  },
  emits: ['choose'],
  setup(props, { emit }) {
    const at = computed(() => props.options.findIndex(([value]) => value === props.value));
    /** Options with their index, those of a group in a list of their own. */
    const parts = computed(() => {
      const all = props.options.map(([, text, group = ''], index) => ({ text, group, index }));
      return [...new Set(all.map(({ group }) => group))].map((group) => ({ group, options: all.filter((option) => option.group === group) }));
    });
    function choose(event) {
      const [value] = props.options[event.target.value];
      event.target.value = String(at.value); // the stored value decides what is shown
      emit('choose', value);
    }
    return { at, parts, choose };
  },
  template: `
    <span class="slot menu-slot" :class="{ missing: at < 0 }">
      <TilePicture v-if="sign" v-bind="sign" :palette="palette"/><PixelIcon v-if="icon" :name="icon"/>{{ options[at]?.[1] ?? empty }}
      <select :aria-label="label" :value="String(at)" @change="choose">
        <option v-if="at < 0" value="-1" disabled>{{ empty }}</option>
        <template v-for="{ group, options: own } in parts" :key="group">
          <optgroup v-if="group" :label="group"><option v-for="{ text, index } in own" :key="index" :value="String(index)">{{ text }}</option></optgroup>
          <template v-else><option v-for="{ text, index } in own" :key="index" :value="String(index)">{{ text }}</option></template>
        </template>
      </select>
    </span>`,
};

/** A whole number within limits. Emits: choose(value) */
export const SlotNumber = {
  props: { value: { type: Number, required: true }, min: { type: Number, required: true }, max: { type: Number, required: true }, label: { type: String, required: true } },
  emits: ['choose'],
  setup(props, { emit }) {
    function choose(event) {
      const typed = event.target.value.trim() === '' ? NaN : Math.round(Number(event.target.value));
      const value = Number.isFinite(typed) ? Math.max(props.min, Math.min(props.max, typed)) : props.value;
      event.target.value = String(value);
      emit('choose', value);
    }
    return { choose };
  },
  template: `
    <input type="number" class="slot number-slot" :min="min" :max="max" :value="value" :aria-label="label"
      :style="{ width: Math.max(2, String(value).length) + 3 + 'ch' }" @change="choose" @keydown.enter="$event.target.blur()">`,
};

const BLOCK = { block: { type: Object, required: true } };

export const TargetSlot = {
  components: { SlotMenu, TilePicture },
  props: BLOCK,
  setup(props) {
    const logic = useLogic();
    const shown = computed(() => logic.describe(props.block.target));
    /** Without a world to click in: no single other object. */
    const options = computed(() => [['self', logic.selfName], ['player', 'Spielfigur'], ...(props.block.kind === 'set' ? logic.groups : [])]);
    const isAimed = computed(() => logic.aimedId === props.block.id);
    const aim = (event) => logic.wasDragged(event) || logic.aim(props.block.id);
    return { logic, shown, options, isAimed, aim };
  },
  template: `
    <button v-if="logic.aim" type="button" class="slot" :class="{ aimed: isAimed, missing: !shown }" title="In der Welt anklicken" @click="aim">
      <template v-if="shown && !isAimed"><TilePicture v-if="shown.sign" v-bind="shown.sign" :palette="logic.palette"/>{{ shown.name }}</template>
      <template v-else>Wer oder was?</template>
    </button>
    <SlotMenu v-else label="Wer" :options="options" :value="block.target" :sign="shown?.sign" :palette="logic.palette"
      empty="Wer oder was?" @choose="(target) => logic.setTarget(block, target)"/>`,
};

export const PropertySlot = {
  components: { SlotMenu },
  props: BLOCK,
  setup(props) {
    const logic = useLogic();
    const options = computed(() => {
      const template = logic.meantBy(props.block.target);
      const properties = template ? [...fixedIdsFor(props.block.target, template).map((id) => [id, FIXED_NAMES[id]]), ...template.properties.map(({ id, name }) => [id, name])] : [];
      const hasItems = props.block.kind === 'if' && props.block.target === 'player';
      return hasItems ? [...properties, ...logic.items.map(({ id, name }) => [itemProperty(id), name, 'Gegenstände'])] : properties;
    });
    const sign = computed(() => logic.signOfItem(itemOf(props.block.property)));
    return { logic, options, sign };
  },
  template: `<SlotMenu label="Eigenschaft" :options="options" :value="block.property" :sign="sign" :palette="logic.palette" @choose="(property) => logic.setProperty(block, property)"/>`,
};

/** The type of the chosen property. */
const useType = (props, logic) => computed(() => typeFor(props.block.target, logic.meantBy(props.block.target), props.block.property));

/** A fixed word, for numbers a menu. key: field of the block */
const wordSlot = (key, word, options, label) => ({
  components: { SlotMenu },
  props: BLOCK,
  setup(props) {
    const logic = useLogic();
    return { logic, type: useType(props, logic), key, word, options, label };
  },
  template: `
    <SlotMenu v-if="type === 'number'" :label="label" :options="options" :value="block[key]" @choose="(value) => logic.change(block.id, { [key]: value })"/>
    <template v-else>{{ word }}</template>`,
});
export const CompareSlot = wordSlot('compare', 'ist', [['is', 'ist'], ['atLeast', 'mindestens'], ['atMost', 'höchstens']], 'Vergleich');
export const ModeSlot = wordSlot('mode', 'auf', [['to', 'auf'], ['by', 'um']], 'Auf einen Wert oder um einen Wert');

/** A number is changed "um" a value, everything else is set. */
export const SetWord = { props: BLOCK, template: `<span>{{ block.mode === 'by' ? 'Ändere' : 'Setze' }}</span>` };

/** Giving or taking. */
export const GiveSlot = {
  components: { SlotMenu },
  props: BLOCK,
  setup: () => ({ logic: useLogic(), options: [['give', 'Gib'], ['take', 'Nimm']] }),
  template: `<SlotMenu label="Geben oder nehmen" :options="options" :value="block.mode" @choose="(mode) => logic.change(block.id, { mode })"/>`,
};
export const AmountSlot = {
  components: { SlotNumber },
  props: BLOCK,
  setup: () => ({ logic: useLogic(), MAX_ITEM_COUNT }),
  template: `<SlotNumber label="Anzahl" :value="block.count" :min="1" :max="MAX_ITEM_COUNT" @choose="(count) => logic.change(block.id, { count })"/>`,
};
export const ItemSlot = {
  components: { SlotMenu },
  props: BLOCK,
  setup(props) {
    const logic = useLogic();
    const options = computed(() => logic.items.map(({ id, name }) => [id, name]));
    const sign = computed(() => logic.signOfItem(props.block.itemId));
    return { logic, options, sign };
  },
  template: `
    <SlotMenu label="Gegenstand" :options="options" :value="block.itemId" :sign="sign" :palette="logic.palette"
      :empty="options.length ? 'Welcher Gegenstand?' : 'Lege zuerst einen Gegenstand an'" @choose="(itemId) => logic.change(block.id, { itemId })"/>`,
};

export const SoundSlot = {
  components: { SlotMenu },
  props: BLOCK,
  setup() {
    const logic = useLogic();
    return { logic, options: computed(() => logic.sounds.map(({ id, name }) => [id, name])) };
  },
  template: `
    <SlotMenu label="Geräusch" icon="sound" :options="options" :value="block.soundId"
      :empty="options.length ? 'Welches Geräusch?' : 'Lege zuerst ein Geräusch an'" @choose="(soundId) => logic.change(block.id, { soundId })"/>`,
};
export const SongSlot = {
  components: { SlotMenu },
  props: BLOCK,
  setup() {
    const logic = useLogic();
    return { logic, options: computed(() => [...logic.songs.map(({ id, name }) => [id, name]), [NO_SONG, 'keine Musik']]) };
  },
  template: `<SlotMenu label="Musik" icon="music" :options="options" :value="block.songId" empty="Welche Musik?" @choose="(songId) => logic.change(block.id, { songId })"/>`,
};

export const ValueSlot = {
  components: { SlotMenu, SlotNumber, TilePicture },
  props: BLOCK,
  setup(props) {
    const logic = useLogic();
    const sign = computed(() => logic.signOf(props.block.value));
    const pick = (event) => logic.wasDragged(event) || logic.pick(props.block.id);
    const set = (value) => logic.change(props.block.id, { value });
    const directions = computed(() => (props.block.kind === 'set' && props.block.target !== 'player' ? [...DIRECTIONS, TO_PLAYER] : DIRECTIONS));
    const limits = computed(() => (itemOf(props.block.property) === null ? { min: -MAX_NUMBER, max: MAX_NUMBER } : { min: 0, max: MAX_ITEM_COUNT }));
    /** Those of the character that the block means. */
    const looks = computed(() => (logic.meantBy(props.block.target)?.looks ?? []).map(({ id, name }) => [id, name]));
    return { logic, type: useType(props, logic), sign, pick, set, directions, looks, limits, YES_NO, EMPTY };
  },
  template: `
    <button v-if="type === 'picture'" type="button" class="slot menu-slot" title="Bild wählen" @click="pick">
      <TilePicture v-if="sign" v-bind="sign" :palette="logic.palette"/><template v-else>Leer</template>
      <template v-if="block.kind === 'set' && block.value?.count > 1">{{ block.value.count }} Tiles</template>
    </button>
    <SlotMenu v-else-if="type === 'boolean'" label="Wert" :options="YES_NO" :value="block.value" @choose="set"/>
    <SlotMenu v-else-if="type === 'direction'" label="Wert" :options="directions" :value="block.value" @choose="set"/>
    <SlotMenu v-else-if="type === 'look'" label="Wert" :options="looks" :value="block.value" empty="Welches?" @choose="set"/>
    <SlotNumber v-else-if="type === 'number'" label="Wert" :value="block.value" v-bind="limits" @choose="set"/>
    <span v-else class="slot missing">{{ EMPTY }}</span>`,
};

/** Grows with its text: the copy behind it gives the size. Emits: write(text), enter */
const SlotText = {
  props: { value: { type: String, required: true }, max: { type: Number, required: true }, label: { type: String, default: 'Text' }, hint: { type: String, default: 'Text' }, isMissing: Boolean },
  emits: ['write', 'enter'],
  template: `
    <label class="slot text-slot" :class="{ missing: isMissing }" :data-text="value || hint">
      <textarea rows="1" cols="1" :maxlength="max" :value="value" :placeholder="hint" :aria-label="label" @input="$emit('write', $event.target.value.replace(/\\n/g, ' '))"
        @keydown.enter.prevent="$event.target.blur(); $emit('enter')"></textarea>
    </label>`,
};

const LINES = ['Zeile 1', 'Zeile 2'];

/** The text of "Zeige" and "Frage": what stands in the first line of the dialogue and what in the second. */
export const TextSlot = {
  components: { SlotText },
  props: BLOCK,
  setup(props) {
    const logic = useLogic();
    const element = ref(null);
    return {
      element, MAX_TEXT, LINES,
      lines: computed(() => linesOf(props.block.text)),
      write: (at, line) => logic.change(props.block.id, { text: withLine(props.block.text, at, line) }),
      goOn: (at) => at === 0 && element.value.querySelectorAll('textarea')[1].focus(),
    };
  },
  template: `
    <span ref="element" class="text-lines">
      <SlotText v-for="(line, at) in lines" :key="at" :value="line" :max="MAX_TEXT" :label="LINES[at]" :hint="LINES[at]" :is-missing="!block.text.trim()"
        @write="(text) => write(at, text)" @enter="goOn(at)"/>
    </span>`,
};

/** One answer of a question, and a button that takes it away. */
export const AnswerSlot = {
  components: { SlotText },
  props: { ...BLOCK, answer: { type: Object, required: true } },
  setup(props) {
    const logic = useLogic();
    const remove = (event) => logic.wasDragged(event) || logic.removeAnswer(props.block.id, props.answer.id);
    return { logic, remove, MAX_ANSWER };
  },
  template: `
    <SlotText :value="answer.text" :max="MAX_ANSWER" label="Antwort" :is-missing="!answer.text.trim()" @write="(text) => logic.writeAnswer(block.id, answer.id, text)"/>
    <button v-if="block.answers.length > 1" type="button" class="answer-delete" :aria-label="'Antwort ' + answer.text + ' löschen'" title="Antwort löschen" @click="remove">✕</button>`,
};

export const DirectionSlot = {
  components: { SlotMenu },
  props: BLOCK,
  setup(props) {
    const options = computed(() => {
      const { kind, target } = props.block;
      if (kind !== 'move') return DIRECTIONS;
      return [...DIRECTIONS, AHEAD, ['random', 'zufällig'], ...(target === 'player' ? [] : [TO_PLAYER])];
    });
    return { logic: useLogic(), options };
  },
  template: `<SlotMenu label="Richtung" :options="options" :value="block.direction" @choose="(direction) => logic.change(block.id, { direction })"/>`,
};

/** Where "Öffne Welt" leads; the dialog is in logic-editor.js. */
export const GoalSlot = {
  props: BLOCK,
  setup(props) {
    const logic = useLogic();
    const text = computed(() => logic.describeGoal(props.block));
    const isAimed = computed(() => logic.choosingGoal?.id === props.block.id);
    const choose = (event) => logic.wasDragged(event) || logic.chooseGoal(props.block.id);
    return { text, isAimed, choose };
  },
  template: `<button type="button" class="slot" :class="{ aimed: isAimed, missing: !text }" title="Welt und Feld wählen" @click="choose">{{ (!isAimed && text) || 'Ziel wählen' }}</button>`,
};

export const CountSlot = {
  components: { SlotNumber },
  props: BLOCK,
  setup: () => ({ logic: useLogic(), MAX_MOVE }),
  template: `<SlotNumber label="Felder" :value="block.count" :min="1" :max="MAX_MOVE" @choose="(count) => logic.change(block.id, { count })"/>
    {{ block.count === 1 ? 'Feld' : 'Felder' }} weit in`,
};
export const MannerSlot = {
  components: { SlotMenu },
  props: BLOCK,
  setup: () => ({ logic: useLogic(), options: [['walk', 'gehend'], ['jump', 'springend']] }),
  template: `<SlotMenu label="Wie" :options="options" :value="block.manner" @choose="(manner) => logic.change(block.id, { manner })"/>`,
};
export const DurationSlot = {
  components: { SlotNumber },
  props: BLOCK,
  setup: (props) => ({
    logic: useLogic(), limits: computed(() => (props.block.kind === 'wait' ? { min: MIN_WAIT, max: MAX_WAIT } : { min: MIN_MOVE_TIME, max: MAX_MOVE_TIME })),
  }),
  template: `<SlotNumber label="Millisekunden" :value="block.duration" v-bind="limits"
    @choose="(duration) => logic.change(block.id, { duration })"/> ms`,
};

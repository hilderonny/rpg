// The text box of the game with its answers, in the design of the game; also for the preview. Mechanisms: docs/architecture/design.md
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch, watchEffect } from '../vendor/vue.esm-browser.prod.js';
import { FRAME_TILE, hasFrame, readableOn } from '../domain/design.js';
import { pageAt, pagesOf } from '../domain/pages.js';
import { toRgba } from '../domain/palette.js';
import { placeOnSheet, sheetOf } from './world-canvas.js';

/** Milliseconds that answers are seen before one can be taken: who turns texts quickly must not answer by accident. */
const READING = 200;
/** A tile of the frame on the screen, in CSS pixels. */
const TILE = 2 * FRAME_TILE;
/** Widest box and height of a text, in tiles. */
const MAX_COLUMNS = 20;
const TEXT_ROWS = 3;
/** Left and right of the answers, and above and below: the tiles of the edge stay free, as in styles.css (0078). */
const AROUND = 2 * TILE;

/** Nine tiles as a frame of any size in tiles; edges and middle repeat. */
export const FrameCanvas = {
  props: { game: { type: Object, required: true }, columns: { type: Number, required: true }, rows: { type: Number, required: true } },
  setup(props) {
    const canvas = ref(null);
    /** Which of three tiles. */
    const third = (at, length) => (at === 0 ? 0 : at === length - 1 ? 2 : 1);
    function draw() {
      const { game: { design, tilesets, palette }, columns, rows } = props;
      Object.assign(canvas.value, { width: columns * FRAME_TILE, height: rows * FRAME_TILE });
      const context = canvas.value.getContext('2d');
      const pictures = design.frame.map((tile) => {
        const tileset = tile && tilesets.find(({ id }) => id === tile.tilesetId);
        if (!tileset) return null;
        const { canvas: sheet, indexes } = sheetOf(tileset, palette);
        return { sheet, ...placeOnSheet(tileset, indexes.get(tile.tileId)) };
      });
      for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
          const picture = pictures[third(row, rows) * 3 + third(column, columns)];
          if (!picture) continue;
          const { sheet, x, y } = picture;
          context.drawImage(sheet, x, y, FRAME_TILE, FRAME_TILE, column * FRAME_TILE, row * FRAME_TILE, FRAME_TILE, FRAME_TILE);
        }
      }
    }
    onMounted(() => watchEffect(draw, { flush: 'post' }));
    return { canvas };
  },
  template: '<canvas ref="canvas" class="frame" aria-hidden="true"></canvas>',
};

/**
 * Shows a speech in parts of at most two lines, the answers with the last one. Emits: done(answerId) after the last part.
 * Slot: a window above it, gets columns and isFramed.
 * For its parent: press() is the button A, choose(way) moves the choice, take(index) answers, asks tells whether answers are shown.
 */
export const SpeechBox = {
  components: { FrameCanvas },
  props: {
    /** Tilesets, palette and design count. */
    game: { type: Object, required: true },
    /** See speechOf; null: closed. It stays in the page, so that a new text can be measured. */
    speech: { type: Object, default: null },
  },
  emits: ['done'],
  setup(props, { emit }) {
    const box = ref(null);
    const probe = ref(null);
    const answers = ref(null);

    // Look

    const isFramed = computed(() => hasFrame(props.game.design));
    const look = computed(() => {
      const { game: { design: { textSlot, markSlot }, palette } } = props;
      const colors = {};
      if (textSlot !== null) colors['--speech'] = palette[textSlot];
      if (markSlot !== null) {
        colors['--mark'] = palette[markSlot];
        // On a colour that is hardly there the text looks as on the frame
        colors['--on-mark'] = toRgba(palette[markSlot])[3] < 128 ? 'var(--speech)' : readableOn(palette[markSlot]);
      }
      return colors;
    });
    /** Width of the text in tiles. */
    const columns = ref(MAX_COLUMNS);
    /** Size of the frame around the answers in tiles. */
    const choice = ref({ columns: TEXT_ROWS, rows: TEXT_ROWS });
    const widthOf = (tiles) => (isFramed.value ? { width: `${tiles * TILE}px` } : undefined);

    // Parts

    const pages = shallowRef(pagesOf('', () => true));
    const at = ref(0);
    /** First character of the part that the player has turned to: turning the phone must not lose it. */
    let seen = 0;
    /** Index of the answer that A takes. */
    const chosen = ref(0);
    const isLast = computed(() => at.value === pages.value.length - 1);
    const asks = computed(() => isLast.value && Boolean(props.speech?.answers.length));
    let askedAt = performance.now(); // a save can begin with a question
    watch(asks, (isAsked) => isAsked && (askedAt = performance.now()), { flush: 'sync' });

    /** Whether the part needs at most two lines. */
    function fits(part) {
      probe.value.textContent = part;
      return probe.value.offsetHeight <= 2.5 * parseFloat(getComputedStyle(probe.value).lineHeight);
    }
    function split() {
      if (!probe.value?.offsetWidth) return; // the preview is hidden
      pages.value = pagesOf(props.speech?.text ?? '', fits);
      at.value = pageAt(pages.value, seen);
      probe.value.textContent = '';
    }
    watch(() => props.speech, () => {
      seen = 0;
      chosen.value = 0;
      split();
      askedAt = performance.now(); // also from question to question
    });

    /** As many tiles as the answers need. */
    function wrapAnswers() {
      const list = answers.value;
      if (!list) return;
      Object.assign(list.style, { width: '', height: '', maxWidth: '' });
      if (!isFramed.value) return;
      list.style.maxWidth = `${columns.value * TILE - AROUND}px`;
      const tilesFor = (length) => Math.max(3, Math.ceil(length / TILE - 0.01));
      const wide = tilesFor(list.getBoundingClientRect().width + AROUND);
      list.style.width = `${wide * TILE - AROUND}px`;
      const high = tilesFor(list.getBoundingClientRect().height + AROUND);
      list.style.height = `${high * TILE - AROUND}px`;
      choice.value = { columns: wide, rows: high };
    }
    /** After everything that changes sizes. */
    async function layout() {
      if (!box.value?.clientWidth) return;
      columns.value = Math.max(TEXT_ROWS, Math.min(MAX_COLUMNS, Math.floor(box.value.clientWidth / TILE)));
      await nextTick();
      if (!box.value) return;
      split();
      await nextTick();
      wrapAnswers();
    }
    watch([asks, () => props.speech], wrapAnswers, { flush: 'post' });
    watch(() => [isFramed.value, props.game.design.font], layout, { flush: 'post' });
    const observer = new ResizeObserver(layout);
    onMounted(() => {
      observer.observe(box.value);
      layout();
      addEventListener('resize', layout); // low windows have a smaller font
      document.fonts.addEventListener('loadingdone', layout);
    });
    onBeforeUnmount(() => {
      observer.disconnect();
      removeEventListener('resize', layout);
      document.fonts.removeEventListener('loadingdone', layout);
    });

    // Input

    function press() {
      if (!isLast.value) {
        at.value++;
        seen = pages.value[at.value].from;
      } else if (asks.value) take(chosen.value);
      else emit('done');
    }
    /** @param {number} index */
    function take(index) {
      if (performance.now() - askedAt >= READING) emit('done', props.speech.answers[index].id);
    }
    /** @param {1|-1} way */
    function choose(way) {
      const { length } = props.speech.answers;
      chosen.value = (chosen.value + way + length) % length;
      const buttons = [...answers.value.querySelectorAll('button')];
      if (buttons.includes(document.activeElement)) nextTick(() => buttons[chosen.value]?.focus());
    }
    /** From assistive technology only: pointers and keys have chosen already. */
    const onAnswerClick = (event, index) => event.detail === 0 && take(index);

    return {
      box, probe, answers, isFramed, look, columns, choice, widthOf, pages, at, chosen, isLast, asks, TEXT_ROWS,
      press, take, choose, onAnswerClick,
    };
  },
  template: `
    <div ref="box" class="speech" :class="{ away: !speech, framed: isFramed, pixel: game.design.font === 'pixel' }" :style="look">
      <div class="speech-column" :style="widthOf(columns)">
        <div v-if="asks" :key="speech.answers[0].id + speech.text" class="choice-box" :class="{ panel: !isFramed }" :style="widthOf(choice.columns)">
          <FrameCanvas v-if="isFramed" :game="game" v-bind="choice"/>
          <div ref="answers" class="answers" role="group" aria-label="Antworten">
            <button v-for="({ id, text }, index) in speech.answers" :key="id" type="button" :class="{ on: index === chosen }"
              @focus="chosen = index" @click="onAnswerClick($event, index)">{{ text }}</button>
          </div>
        </div>
        <slot :columns="columns" :is-framed="isFramed"/>
        <div class="say" :class="{ panel: !isFramed }">
          <FrameCanvas v-if="isFramed" :game="game" :columns="columns" :rows="TEXT_ROWS"/>
          <div class="say-text" role="status">{{ pages[at].text }}</div>
          <div ref="probe" class="say-text probe" aria-hidden="true"></div>
          <i v-if="!isLast"></i>
        </div>
      </div>
    </div>`,
};

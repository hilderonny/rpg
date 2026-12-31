// What the player character has with it: the window above the text box. Mechanisms: docs/architecture/items.md
import { computed, nextTick, onMounted, ref, watch } from '../vendor/vue.esm-browser.prod.js';
import { nextInBag } from '../domain/item.js';
import { TilePicture, signOfCell } from './base.js';
import { FrameCanvas } from './speech-box.js';

/** Height of the window in tiles of the frame. */
const ROWS = 4;

/** Emits: choose(index). For its parent: move(direction) moves the choice. */
export const BagWindow = {
  components: { FrameCanvas, TilePicture },
  props: {
    game: { type: Object, required: true },
    /** See bagOf. */
    content: { type: Array, required: true },
    chosen: { type: Number, required: true },
    /** From the text box: width in tiles, and whether the game has a frame of its own. */
    columns: { type: Number, required: true }, isFramed: Boolean,
  },
  emits: ['choose'],
  setup(props, { emit }) {
    const list = ref(null);
    const entries = computed(() => props.content.map(({ item, count }) => ({ item, count, sign: signOfCell(item.picture, props.game.tilesets) })));
    /** @param {import('../domain/game.js').Direction} direction */
    function move(direction) {
      if (!props.content.length) return;
      const perRow = getComputedStyle(list.value).gridTemplateColumns.split(' ').length;
      const next = nextInBag(props.chosen, props.content.length, perRow, direction);
      emit('choose', next);
      if (list.value.contains(document.activeElement)) list.value.children[next].focus();
    }
    /** Whether items follow below the visible ones. */
    const hasMore = ref(false);
    const look = ({ scrollTop, clientHeight, scrollHeight }) => (hasMore.value = scrollTop + clientHeight < scrollHeight - 1);
    function show() {
      if (!list.value) return;
      list.value.children[props.chosen]?.scrollIntoView({ block: 'nearest' });
      look(list.value);
    }
    // Turning a phone changes the rows
    watch(() => [props.chosen, props.columns], () => nextTick(show));
    onMounted(show);
    return { list, entries, move, hasMore, look, ROWS };
  },
  template: `
    <div class="bag" :class="{ panel: !isFramed }">
      <FrameCanvas v-if="isFramed" :game="game" :columns="columns" :rows="ROWS"/>
      <div ref="list" class="bag-items" role="group" aria-label="Tasche" @scroll.passive="look($event.target)">
        <button v-for="({ item, count, sign }, index) in entries" :key="item.id" type="button" :class="{ on: index === chosen }" :aria-pressed="index === chosen"
          :aria-label="count > 1 ? item.name + ', ' + count : item.name" @click="$emit('choose', index)">
          <TilePicture v-if="sign" v-bind="sign" :palette="game.palette"/>
          <span v-else aria-hidden="true">{{ [...item.name][0] }}</span>
          <b v-if="count > 1">{{ count }}</b>
        </button>
      </div>
      <i v-if="hasMore"></i>
    </div>`,
};

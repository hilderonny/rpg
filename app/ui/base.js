// Basic components of the interface; their look is in styles.css.
import { onBeforeUnmount, onMounted, ref, watchEffect } from '../vendor/vue.esm-browser.prod.js';
import { lookOf } from '../domain/actor.js';
import { isActor } from '../domain/game.js';
import { isEmpty, trim } from '../domain/paint.js';
import { tileImage } from '../domain/tileset.js';
import { putPicture } from './pictures.js';

export const RpgButton = {
  props: { gold: Boolean },
  template: `<button type="button" class="button" :class="{ gold }"><slot/></button>`,
};

/** Modal window. Escape and a click beside it close it. In `body`, so that hiding an editor cannot hide it. Emits: close */
export const RpgDialog = {
  props: { title: { type: String, required: true }, wide: Boolean, broad: Boolean },
  emits: ['close'],
  setup(props, { emit }) {
    const element = ref(null);
    onMounted(() => element.value.showModal());
    const pressedOutside = ref(false);
    return {
      element,
      onPress: (event) => (pressedOutside.value = event.target === element.value),
      onClick: (event) => pressedOutside.value && event.target === element.value && emit('close'),
    };
  },
  template: `
    <Teleport to="body"><dialog ref="element" class="dialog" :class="{ wide, broad }" aria-labelledby="dialog-title"
      @cancel.prevent="$emit('close')" @pointerdown="onPress" @click="onClick">
      <div class="panel dialog-panel">
        <h1 id="dialog-title">{{ title }}</h1>
        <slot/>
        <div class="dialog-buttons"><slot name="buttons"/></div>
      </div>
    </dialog></Teleport>`,
};

/** Asks for a name. Emits: close, done(name) */
export const NameDialog = {
  components: { RpgButton, RpgDialog },
  props: { title: { type: String, required: true }, action: { type: String, required: true }, start: { type: String, default: '' } },
  emits: ['close', 'done'],
  setup(props, { emit }) {
    const name = ref(props.start);
    const input = ref(null);
    onMounted(() => input.value.select());
    return { name, input, submit: () => name.value.trim() && emit('done', name.value) };
  },
  template: `
    <RpgDialog :title="title" @close="$emit('close')">
      <form id="name-form" @submit.prevent="submit">
        <label for="name-field"><h3>Name</h3></label>
        <input id="name-field" ref="input" v-model="name" class="field" maxlength="60" autocomplete="off" autofocus>
      </form>
      <template #buttons>
        <RpgButton @click="$emit('close')">Abbrechen</RpgButton>
        <RpgButton gold type="submit" form="name-form" :disabled="!name.trim()">{{ action }}</RpgButton>
      </template>
    </RpgDialog>`,
};

/** Button "Mehr", or three dots, that opens a list. entries: [label, action][] */
export const MoreMenu = {
  components: { RpgButton },
  props: {
    entries: { type: Array, required: true }, label: { type: String, required: true }, up: Boolean, dots: Boolean,
  },
  setup(props) {
    const open = ref(false);
    const element = ref(null);
    /** Fixed place of the list below or above the three dots, so that a scrolling panel does not cut it off. */
    const place = ref({});
    const closeOutside = (event) => {
      if (!element.value?.contains(event.target)) open.value = false;
    };
    const closeOnScroll = () => (open.value = false);
    onMounted(() => {
      document.addEventListener('pointerdown', closeOutside);
      document.addEventListener('scroll', closeOnScroll, true);
    });
    onBeforeUnmount(() => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('scroll', closeOnScroll, true);
    });
    const toggle = () => {
      const { right, top, bottom } = element.value.getBoundingClientRect();
      const height = props.entries.length * 44 + 24;
      const vertical = bottom + height > innerHeight ? { top: 'auto', bottom: `${innerHeight - top + 8}px` } : { top: `${bottom + 8}px` };
      place.value = { ...vertical, right: `${Math.min(innerWidth - right, innerWidth - 180)}px` };
      open.value = !open.value;
    };
    const close = () => {
      open.value = false;
      element.value.querySelector('button').focus();
    };
    const choose = (action) => {
      close();
      action();
    };
    return { open, element, place, toggle, close, choose };
  },
  template: `
    <div ref="element" class="menu" :class="{ dots }" @keydown.esc="close">
      <button v-if="dots" type="button" class="dots-button" :aria-expanded="open" :aria-label="label" @click="toggle"><i></i></button>
      <RpgButton v-else :aria-expanded="open" :aria-label="label" @click="open = !open">Mehr</RpgButton>
      <ul v-if="open" class="panel menu-list" :class="{ up }" :style="dots ? place : {}">
        <li v-for="[text, action] in entries" :key="text"><button type="button" @click="choose(action)">{{ text }}</button></li>
      </ul>
    </div>`,
};

/** A tile, drawn with the palette of its game. */
export const TilePicture = {
  props: {
    pixels: { type: Uint8Array, required: true },
    width: { type: Number, required: true },
    height: { type: Number, required: true },
    palette: { type: Array, required: true },
    scale: { type: Number, default: 3 },
  },
  setup(props) {
    const canvas = ref(null);
    // after the canvas has its new size, because that empties it
    onMounted(() => watchEffect(() => putPicture(canvas.value.getContext('2d'), props, props.palette), { flush: 'post' }));
    return { canvas };
  },
  template: `<canvas ref="canvas" class="tile" :width="width" :height="height"
    :style="{ width: width * scale + 'px', height: height * scale + 'px' }"></canvas>`,
};

const SIGN = 32;
/** A painted tile without its empty border, as a small picture for a list: props of TilePicture, null if it is empty. */
export function signOfTile(tile, tileset, size = SIGN) {
  if (isEmpty(tile)) return null;
  const picture = trim(tileImage(tile, tileset));
  return { ...picture, scale: scaleToFit(picture.width, picture.height, size, size) };
}

/** Of an object or a character, which shows how it looks downwards. @param {import('../domain/game.js').Template|null|undefined} template @param {import('../domain/game.js').Tileset[]} tilesets */
export function signOfTemplate(template, tilesets, size = SIGN) {
  if (!template) return null;
  if (!isActor(template)) return signOfCell(template.picture, tilesets, size);
  const look = lookOf(template, null, 'down');
  const tileset = look && tilesets.find((entry) => entry.id === look.tilesetId);
  const tile = tileset?.tiles.find((entry) => entry.id === look?.tileId);
  return tileset && tile ? signOfTile(tile, tileset, size) : null;
}

/** The whole tile of a cell in a square of this size; null without a tile. @param {import('../domain/game.js').Cell|null|undefined} cell @param {import('../domain/game.js').Tileset[]} tilesets */
export function signOfCell(cell, tilesets, size = SIGN) {
  const tileset = cell && tilesets.find((entry) => entry.id === cell.tilesetId);
  const tile = tileset?.tiles.find((entry) => entry.id === cell?.tileId);
  if (!tileset || !tile) return null;
  const { tileWidth: width, tileHeight: height } = tileset;
  return { pixels: tile.pixels, width, height, scale: Math.min(size / width, size / height) };
}

/** Largest scale at which a picture fits into a box; whole numbers from 1 on. */
export function scaleToFit(width, height, boxWidth, boxHeight) {
  const scale = Math.min(boxWidth / width, boxHeight / height);
  return scale < 1 ? scale : Math.floor(scale);
}

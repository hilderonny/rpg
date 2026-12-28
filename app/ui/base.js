// Basic components of the interface; their look is in styles.css.
import { onBeforeUnmount, onMounted, ref, watchEffect } from '../vendor/vue.esm-browser.prod.js';
import { putPicture } from './pictures.js';

export const RpgButton = {
  props: { gold: Boolean },
  template: `<button type="button" class="button" :class="{ gold }"><slot/></button>`,
};

/** Modal window. Escape and a click beside it close it. Emits: close */
export const RpgDialog = {
  props: { title: { type: String, required: true } },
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
    <dialog ref="element" class="dialog" aria-labelledby="dialog-title"
      @cancel.prevent="$emit('close')" @pointerdown="onPress" @click="onClick">
      <div class="panel dialog-panel">
        <h1 id="dialog-title">{{ title }}</h1>
        <slot/>
        <div class="dialog-buttons"><slot name="buttons"/></div>
      </div>
    </dialog>`,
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

/** Button "Mehr" that opens a list. entries: [label, action][] */
export const MoreMenu = {
  components: { RpgButton },
  props: { entries: { type: Array, required: true }, label: { type: String, required: true }, up: Boolean },
  setup() {
    const open = ref(false);
    const element = ref(null);
    const closeOutside = (event) => {
      if (!element.value?.contains(event.target)) open.value = false;
    };
    onMounted(() => document.addEventListener('pointerdown', closeOutside));
    onBeforeUnmount(() => document.removeEventListener('pointerdown', closeOutside));
    const close = () => {
      open.value = false;
      element.value.querySelector('button').focus();
    };
    const choose = (action) => {
      close();
      action();
    };
    return { open, element, close, choose };
  },
  template: `
    <div ref="element" class="menu" @keydown.esc="close">
      <RpgButton :aria-expanded="open" :aria-label="label" @click="open = !open">Mehr</RpgButton>
      <ul v-if="open" class="panel menu-list" :class="{ up }">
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
    onMounted(() => watchEffect(() => putPicture(canvas.value.getContext('2d'), props, props.palette)));
    return { canvas };
  },
  template: `<canvas ref="canvas" class="tile" :width="width" :height="height"
    :style="{ width: width * scale + 'px', height: height * scale + 'px' }"></canvas>`,
};

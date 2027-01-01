// Buttons of the game on the screen, with tiles of the game if it has chosen some; also for the preview. Mechanisms: docs/architecture/design.md
import { computed } from '../vendor/vue.esm-browser.prod.js';
import { DIRECTIONS } from '../domain/game.js';
import { FRAME_TILE } from '../domain/design.js';
import { RpgButton, TilePicture } from './base.js';
import { PixelIcon } from './icons.js';

/** @typedef {import('../domain/game.js').Game} Game */

/** @param {Game} game @param {import('../domain/game.js').FrameTile|null} tile @returns {{ tileset: import('../domain/game.js').Tileset, index: number, pixels: Uint8Array }|null} */
export function tileOfDesign(game, tile) {
  const tileset = tile && game.tilesets.find(({ id }) => id === tile.tilesetId);
  if (!tile || !tileset) return null;
  const index = tileset.tiles.findIndex(({ id }) => id === tile.tileId);
  return { tileset, index, pixels: tileset.tiles[index].pixels };
}

/** What a button shows without a tile. */
export const SIGNS = { up: '↑', left: '←', right: '→', down: '↓', a: 'A' };
/** Cells of the cross, row by row. */
const CELLS = [null, 'up', null, 'left', 'middle', 'right', null, 'down', null];

/** The tile of a button; the slot is shown without one. */
const ButtonTile = {
  components: { TilePicture },
  props: { game: { type: Object, required: true }, name: { type: String, required: true }, scale: { type: Number, required: true } },
  setup: (props) => ({ shown: computed(() => tileOfDesign(props.game, props.game.design.buttons[props.name])), FRAME_TILE }),
  template: `
    <TilePicture v-if="shown" :pixels="shown.pixels" :width="FRAME_TILE" :height="FRAME_TILE" :palette="game.palette" :scale="scale"/>
    <slot v-else/>`,
};

/** The cross. Listeners go to its element. */
export const TouchCross = {
  components: { ButtonTile },
  props: { game: { type: Object, required: true }, /** Its direction. */ steered: { type: String, default: null } },
  setup(props) {
    const hasTile = (name) => Boolean(props.game.design.buttons[name]);
    return { CELLS, SIGNS, hasTile, isOwn: computed(() => DIRECTIONS.some(hasTile)) };
  },
  template: `
    <div class="pad" :class="{ own: isOwn }" aria-hidden="true">
      <template v-for="(name, index) in CELLS" :key="index">
        <b v-if="name && !(isOwn && name === 'middle')" :class="{ on: name === steered, tiled: hasTile(name) }">
          <ButtonTile v-if="name !== 'middle'" :game="game" :name="name" :scale="4">{{ SIGNS[name] }}</ButtonTile>
        </b>
        <span v-else></span>
      </template>
    </div>`,
};

/** The button A. */
export const TouchSpeak = {
  components: { ButtonTile },
  props: { game: { type: Object, required: true } },
  template: `<b class="speak" :class="{ tiled: game.design.buttons.a }" aria-hidden="true"><ButtonTile :game="game" name="a" :scale="5">A</ButtonTile></b>`,
};

/** Opens the bag. */
export const BagButton = {
  components: { ButtonTile, PixelIcon, RpgButton },
  props: { game: { type: Object, required: true }, isOpen: Boolean },
  template: `
    <RpgButton :gold="isOpen" :class="{ tiled: game.design.buttons.bag }" :aria-pressed="isOpen" aria-label="Tasche">
      <ButtonTile :game="game" name="bag" :scale="3"><PixelIcon name="bag"/>Tasche</ButtonTile>
    </RpgButton>`,
};

/** Switches all sound off and on. */
export const SoundButton = {
  components: { PixelIcon, RpgButton },
  props: { isOn: Boolean },
  setup: (props) => ({ title: computed(() => (props.isOn ? 'Ton ausschalten' : 'Ton einschalten')) }),
  template: `<RpgButton class="sound-button" :title="title" :aria-label="title"><PixelIcon :name="isOn ? 'sound' : 'mute'"/></RpgButton>`,
};

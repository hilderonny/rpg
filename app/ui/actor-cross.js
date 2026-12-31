// Middle: the four directions as a cross, in its centre the character walking on the spot.
import { computed, onBeforeUnmount, onMounted, ref, watch } from '../vendor/vue.esm-browser.prod.js';
import { lookIndexAt, lookOf, placeOnCell } from '../domain/actor.js';
import { EMPTY_SLOT } from '../domain/palette.js';
import { DIRECTION_NAMES, useActorEditor } from './actor-state.js';
import { TilePicture, scaleToFit } from './base.js';
import { drawActor } from './game-scene.js';
import { STAGE, STAGE_PERIOD, createStage } from './pictures.js';
import { countText } from './texts.js';

/** Between the cards, as in styles.css. */
const GAP = 18;
/** Largest zoom of the stage. */
const ZOOM = 4;
/** The feet stand this far below the middle, in pixels of the world. */
const FEET = 5;

/** Rows from the uppermost painted one to the lower edge. @param {import('../domain/game.js').Tile} tile @param {import('../domain/game.js').Tileset} tileset */
function paintedHeight({ pixels }, { tileWidth, tileHeight }) {
  const first = pixels.findIndex((slot) => slot !== EMPTY_SLOT);
  return first < 0 ? 0 : tileHeight - Math.floor(first / tileWidth);
}

export const ActorCross = {
  components: { TilePicture },
  setup() {
    const editor = useActorEditor();
    const cross = ref(null);
    const canvas = ref(null);
    /** Size of one card. */
    const room = ref({ width: 0, height: 0 });
    const observer = new ResizeObserver(([{ contentRect }]) => {
      const { width, height } = contentRect;
      if (width && height) room.value = { width: (width - 2 * GAP) / 3, height: (height - 2 * GAP) / 3 };
    });

    /** Beside the picture there is room for the name. */
    const box = computed(() => ({
      width: Math.max(48, Math.min(96, room.value.width - 150)),
      height: Math.max(48, Math.min(128, room.value.height - 24)),
    }));
    const now = computed(() => {
      const { shown } = editor;
      return shown ? lookIndexAt(shown.look, shown.index, shown.tileset.tiles.length, editor.time) : -1;
    });
    const cards = computed(() => {
      const [first] = editor.actor.looks;
      return Object.entries(DIRECTION_NAMES).map(([direction, name]) => {
        const shown = editor.show(editor.look.directions[direction]);
        const isOn = direction === editor.direction;
        const { tileWidth, tileHeight } = shown?.tileset ?? editor.tileset ?? { tileWidth: 16, tileHeight: 32 };
        const scale = scaleToFit(tileWidth, tileHeight, box.value.width, box.value.height);
        return {
          direction, name, isOn, shown, scale,
          size: { width: `${tileWidth * scale}px`, height: `${tileHeight * scale}px` },
          tile: shown?.tileset.tiles[isOn ? now.value : shown.index],
          note: shown ? countText(shown.count, 'Tile', 'Tiles') : editor.look.directions.down ? 'wie unten' : editor.look.id === first.id ? 'noch leer' : `wie „${first.name}“`,
        };
      });
    });

    // Stage

    const stages = { across: createStage(), upright: createStage(true) };
    /** What the character shows in the chosen direction, also if that is empty. */
    const walking = computed(() => editor.show(lookOf(editor.actor, editor.look.id, editor.direction)));
    function draw() {
      if (!canvas.value || !room.value.width) return;
      const ratio = devicePixelRatio;
      const width = Math.round(room.value.width * ratio);
      const height = Math.round(room.value.height * ratio);
      if (canvas.value.width !== width || canvas.value.height !== height) Object.assign(canvas.value, { width, height });
      const context = canvas.value.getContext('2d');

      // Large characters are shown smaller and lower, so that nobody loses the head
      const tileset = walking.value?.tileset;
      const { index = 0, count = 0 } = walking.value ?? {};
      const tall = tileset ? Math.max(...tileset.tiles.slice(index, index + count).map((tile) => paintedHeight(tile, tileset))) : 0;
      const zoom = Math.max(1, Math.round(Math.max(1, Math.min(ZOOM, Math.floor(room.value.height / (tall + 4)))) * ratio));
      const feet = Math.max(FEET, tall + 2 - height / zoom / 2);
      const { cellWidth, cellHeight } = STAGE;
      const middle = tileset ? placeOnCell(tileset, STAGE).x + tileset.tileWidth / 2 : cellWidth / 2;
      const whole = (value) => Math.round(value * zoom) / zoom;
      const { direction, look, time } = editor;
      const isUpright = direction === 'up' || direction === 'down';
      const view = {
        x: whole(STAGE.x + middle - width / zoom / 2), y: whole(STAGE.y + cellHeight - feet - height / zoom / 2), zoom,
      };
      // The ground passes below, one cell per step; so the pace can be seen
      const way = whole((time / look.stepTime * (isUpright ? cellHeight : cellWidth)) % STAGE_PERIOD) - STAGE_PERIOD / 2;
      const passed = direction === 'up' || direction === 'left' ? -way : way;
      const stage = isUpright ? stages.upright : stages.across;
      const [left, top] = isUpright ? [view.x, view.y + passed] : [view.x + passed, view.y];
      context.imageSmoothingEnabled = false;
      context.drawImage(stage, Math.round(-left * zoom), Math.round(-top * zoom), stage.width * zoom, stage.height * zoom);
      if (!tileset) return;
      const figure = { x: STAGE.x, y: STAGE.y, facing: direction, look: look.id, walked: time };
      drawActor(context, editor.game, editor.actor, STAGE, view, figure);
    }
    watch([() => editor.time, room, walking, () => editor.palette], draw, { flush: 'post' });
    onMounted(() => {
      observer.observe(cross.value);
      draw();
    });
    onBeforeUnmount(() => observer.disconnect());

    return { editor, cross, canvas, cards };
  },
  template: `
      <div ref="cross" class="cross" aria-label="Blickrichtungen">
        <button v-for="card in cards" :key="card.direction" type="button" class="look" :class="[card.direction, { on: card.isOn }]"
          :aria-pressed="card.isOn" @click="editor.chooseDirection(card.direction)">
          <TilePicture v-if="card.shown" :pixels="card.tile.pixels" :width="card.shown.tileset.tileWidth"
            :height="card.shown.tileset.tileHeight" :palette="editor.palette" :scale="card.scale"/>
          <span v-else class="none muted" :style="card.size">Leer</span>
          <span class="look-text"><b>{{ card.name }}</b><span class="muted">{{ card.note }}</span></span>
        </button>
        <canvas ref="canvas" class="stage" :aria-label="editor.actor.name + ' beim Gehen'"></canvas>
      </div>`,
};

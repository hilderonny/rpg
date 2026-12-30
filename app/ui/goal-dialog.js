// Chooses where "Öffne Welt" leads: a world and a free cell of it. For blocks of placed objects and of templates.
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from '../vendor/vue.esm-browser.prod.js';
import { limitView, zoomAt } from '../domain/camera.js';
import { cellOfGoal, goalAt } from '../domain/logic.js';
import { contains } from '../domain/paint.js';
import { beginThings } from '../domain/play.js';
import { solidCells } from '../domain/template.js';
import { RpgButton, RpgDialog } from './base.js';
import { drawThings, shownOf } from './game-scene.js';
import { CHOSEN, FADED, FORBIDDEN, ZOOMS, checks, drawFrame, drawGrid, wheelFor } from './map-tools.js';
import { drawWorld, placeCells } from './world-canvas.js';

/** Pixels until a press moves the view instead of choosing a cell. */
const DRAG_START = 4;
/** On blocked cells, and as lines between the cells. */
const DARK = '#10122a80';
/** Frame around a free cell below the pointer. */
const FREE = '#ffffff';
/** Smallest zoom at the beginning; below it cells are hard to hit. */
const FIRST_ZOOM = 2;

/** Emits: close, done({ worldId, x, y }) as in GotoBlock */
export const GoalDialog = {
  components: { RpgButton, RpgDialog },
  props: { game: { type: Object, required: true },
    /** The block whose goal is chosen. */
    goal: { type: Object, required: true },
    /** World to show if there is no goal yet. */
    openWorldId: { type: String, default: '' },
  },
  emits: ['close', 'done'],
  setup(props, { emit }) {
    const { worlds } = props.game;
    const worldId = ref(props.goal.worldId ?? props.openWorldId);
    const world = computed(() => worlds.find(({ id }) => id === worldId.value) ?? worlds[0]);
    /** The chosen cell, if it is in this world. */
    const chosen = computed(() => (world.value?.id === props.goal.worldId ? cellOfGoal(world.value, props.goal) : null));
    const things = computed(() => shownOf(props.game, world.value, beginThings(props.game, world.value)));
    const solid = computed(() => solidCells(props.game, world.value));
    const isFree = ({ x, y }) => {
      const at = y * world.value.width + x;
      return contains(world.value, { x, y }) && !world.value.blocked[at] && !solid.value.has(at);
    };

    const space = ref(null);
    const canvas = ref(null);
    /** Cell below the pointer. */
    const hover = shallowRef(null);
    const room = shallowRef({ width: 0, height: 0 });
    /** null: not moved yet. @type {import('vue').ShallowRef<import('../domain/camera.js').View|null>} */
    const moved = shallowRef(null);
    const sizeOf = ({ width, height, cellWidth, cellHeight }) => ({ width: width * cellWidth, height: height * cellHeight });
    /** The goal in the middle, else the middle of the world; small worlds as large as they fit. */
    const firstView = computed(() => {
      const { cellWidth, cellHeight } = world.value;
      const { width, height } = room.value;
      const size = sizeOf(world.value);
      const zoom = Math.max(FIRST_ZOOM, ZOOMS.findLast((entry) => size.width * entry <= width && size.height * entry <= height) ?? 0);
      const spot = chosen.value ? { x: (chosen.value.x + 0.5) * cellWidth, y: (chosen.value.y + 0.5) * cellHeight } : { x: size.width / 2, y: size.height / 2 };
      return { x: spot.x - width / zoom / 2, y: spot.y - height / zoom / 2, zoom };
    });
    const view = computed(() => limitView(moved.value ?? firstView.value, room.value, sizeOf(world.value)));
    function open(id) {
      worldId.value = id;
      moved.value = null;
      hover.value = null;
    }

    const spotOf = (event) => {
      const { left, top } = canvas.value.getBoundingClientRect();
      return { x: event.clientX - left, y: event.clientY - top };
    };
    const cellAt = (event) => {
      const { x, y } = spotOf(event);
      return { x: Math.floor((x / view.value.zoom + view.value.x) / world.value.cellWidth), y: Math.floor((y / view.value.zoom + view.value.y) / world.value.cellHeight) };
    };
    function zoom(step, point = { x: room.value.width / 2, y: room.value.height / 2 }) {
      const next = ZOOMS[ZOOMS.indexOf(view.value.zoom) + step];
      if (next) moved.value = zoomAt(view.value, point, next);
    }

    /** The running press. @type {{ id: number, spot: import('../domain/paint.js').Point, view: import('../domain/camera.js').View }|null} */
    let press = null;
    const isMoving = ref(false);
    function onDown(event) {
      if (press || (event.button !== 0 && event.button !== 1)) return;
      canvas.value.setPointerCapture(event.pointerId);
      press = { id: event.pointerId, spot: spotOf(event), view: view.value };
      isMoving.value = event.button === 1;
    }
    function onMove(event) {
      hover.value = cellAt(event);
      if (press?.id !== event.pointerId) return;
      const { x, y } = spotOf(event);
      const [right, down] = [x - press.spot.x, y - press.spot.y];
      if (Math.hypot(right, down) >= DRAG_START) isMoving.value = true;
      if (isMoving.value) moved.value = { ...view.value, x: press.view.x - right / press.view.zoom, y: press.view.y - down / press.view.zoom };
    }
    function onUp(event) {
      if (press?.id !== event.pointerId) return;
      const isClick = !isMoving.value;
      onEnd(event);
      const cell = cellAt(event);
      if (isClick && isFree(cell)) emit('done', goalAt(world.value, cell));
    }
    function onEnd(event) {
      if (press?.id !== event.pointerId) return;
      press = null;
      isMoving.value = false;
    }
    const onWheel = wheelFor({
      zoom(step, event) {
        if (!press) zoom(step, spotOf(event));
      },
      move(right, down) {
        if (!press) moved.value = { ...view.value, x: view.value.x + right / view.value.zoom, y: view.value.y + down / view.value.zoom };
      },
    });

    let frame = 0;
    let timer;
    const request = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    function draw(time) {
      frame = 0;
      clearTimeout(timer);
      if (!room.value.width || !canvas.value) return;
      const { tilesets, palette } = props.game;
      const { layers, characterLayerId, width, height, cellWidth, cellHeight } = world.value;
      const ratio = devicePixelRatio;
      const scale = view.value.zoom * ratio;
      const size = { width: Math.round(room.value.width * ratio), height: Math.round(room.value.height * ratio) };
      if (canvas.value.width !== size.width || canvas.value.height !== size.height) Object.assign(canvas.value, size);
      const place = { x: placeCells(view.value.x, cellWidth, scale), y: placeCells(view.value.y, cellHeight, scale) };
      const context = canvas.value.getContext('2d');
      context.clearRect(0, 0, size.width, size.height);
      context.save();
      context.translate(place.x(0), place.y(0));
      context.fillStyle = context.createPattern(checks, 'repeat');
      context.fillRect(0, 0, place.x(width) - place.x(0), place.y(height) - place.y(0));
      context.restore();
      let wait = Infinity;
      const ground = layers.findIndex(({ id }) => id === characterLayerId);
      const worldWait = drawWorld(context, {
        world: world.value, tilesets, palette, view: view.value, scale, time,
        // Treetops and roofs must not hide the cells
        opacityOf: (layer) => (layer.opacity / 100) * (layers.indexOf(layer) > ground ? FADED : 1),
        drawAfter(layer) {
          if (layer.id === characterLayerId) wait = drawThings(context, props.game, world.value, { ...view.value, zoom: scale }, things.value, time);
        },
      });
      wait = Math.min(wait, worldWait);
      if (wait < Infinity) timer = setTimeout(request, wait);

      context.fillStyle = DARK;
      const [fromX, fromY] = [Math.max(0, Math.floor(view.value.x / cellWidth)), Math.max(0, Math.floor(view.value.y / cellHeight))];
      for (let y = fromY; y < height && place.y(y) < size.height; y++) {
        for (let x = fromX; x < width && place.x(x) < size.width; x++) {
          if (!isFree({ x, y })) context.fillRect(place.x(x), place.y(y), place.x(x + 1) - place.x(x), place.y(y + 1) - place.y(y));
        }
      }
      drawGrid(context, world.value, place, ratio, DARK);
      if (chosen.value) drawFrame(context, place, chosen.value, ratio, CHOSEN);
      if (hover.value && !isMoving.value && contains(world.value, hover.value)) {
        drawFrame(context, place, hover.value, ratio, isFree(hover.value) ? FREE : FORBIDDEN);
      }
    }

    const observer = new ResizeObserver(([{ contentRect: { width, height } }]) => {
      if (width && height) room.value = { width, height };
    });
    watch(() => [world.value, view.value, room.value, hover.value, isMoving.value], request);
    onMounted(() => {
      if (!space.value) return; // no world
      observer.observe(space.value);
      space.value.addEventListener('wheel', onWheel, { passive: false });
    });
    onBeforeUnmount(() => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    });
    return { worlds, world, view, space, canvas, hover, isMoving, open, zoom, onDown, onMove, onUp, onEnd, ZOOMS };
  },
  template: `
    <RpgDialog title="Ziel wählen" :wide="!world" :broad="Boolean(world)" @close="$emit('close')">
      <template v-if="world">
        <div class="row goal-bar"><span>Welt</span>
          <div class="set-buttons">
            <RpgButton v-for="entry in worlds" :key="entry.id" :gold="entry.id === world.id" :aria-pressed="entry.id === world.id" @click="open(entry.id)">{{ entry.name }}</RpgButton>
          </div>
          <span class="space"></span>
          <RpgButton title="Verkleinern (Strg und Mausrad)" aria-label="Verkleinern" :disabled="view.zoom === ZOOMS[0]" @click="zoom(-1)">−</RpgButton>
          <output class="count zoom">{{ view.zoom * 100 }} %</output>
          <RpgButton title="Vergrößern (Strg und Mausrad)" aria-label="Vergrößern" :disabled="view.zoom === ZOOMS.at(-1)" @click="zoom(1)">+</RpgButton>
        </div>
        <div ref="space" class="panel map goal-map">
          <canvas ref="canvas" class="map-overlay" :class="{ moving: isMoving }" :aria-label="'Karte von ' + world.name"
            @pointerdown="onDown" @pointermove="onMove" @pointerup="onUp" @pointercancel="onEnd" @lostpointercapture="onEnd"
            @pointerleave="hover = null" @mousedown.middle.prevent></canvas>
        </div>
        <p class="muted">Klicke auf das Feld, auf dem die Spielfigur ankommen soll. Gesperrte Felder sind abgedunkelt.</p>
      </template>
      <p v-else>Dafür braucht das Spiel eine Welt.</p>
      <template #buttons><RpgButton @click="$emit('close')">Abbrechen</RpgButton></template>
    </RpgDialog>`,
};

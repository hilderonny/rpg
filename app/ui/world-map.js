// The map of the world editor: shows the world, paints with the pen and moves the view.
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from '../vendor/vue.esm-browser.prod.js';
import { contains } from '../domain/paint.js';
import { makeCanvas } from './pictures.js';
import { drawWorld, placeCells } from './world-canvas.js';
import { useWorldEditor } from './world-state.js';

/** Opacity of the other layers when they are faded. */
const FADED = 0.3;
/** Wheel movement that makes one zoom step; touchpads send many small ones. */
const ZOOM_WHEEL = 40;
/** Pixels per line, for browsers that report the wheel in lines. */
const LINE = 40;

/** Ground that shows through empty cells. */
const checks = makeCanvas(16, 16, (context) => {
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, 16, 16);
  context.fillStyle = '#e3e8f3';
  context.fillRect(0, 0, 8, 8);
  context.fillRect(8, 8, 8, 8);
});

export const WorldMap = {
  props: { active: Boolean },
  setup(props) {
    const editor = useWorldEditor();
    const space = ref(null);
    const canvas = ref(null);
    const overlay = ref(null);
    /** Cell below the pointer. */
    const hover = shallowRef(null);
    /** The space bar is held: dragging moves the view. */
    const isHolding = ref(false);
    const isMoving = ref(false);
    /** The running stroke: what happens on moving. */
    let stroke = null;

    const spotOf = (event) => {
      const { left, top } = overlay.value.getBoundingClientRect();
      return { x: event.clientX - left, y: event.clientY - top };
    };
    const cellAt = (event) => {
      const { x, y } = spotOf(event);
      const { view, world } = editor;
      return {
        x: Math.floor((x / view.zoom + view.x) / world.cellWidth),
        y: Math.floor((y / view.zoom + view.y) / world.cellHeight),
      };
    };

    function pen(start) {
      let last = start;
      editor.paint([start]);
      return (event) => {
        const events = event.getCoalescedEvents?.() ?? [];
        const points = (events.length ? events : [event]).map(cellAt);
        editor.paint([last, ...points]);
        last = points.at(-1);
      };
    }
    function hand(event) {
      const { view } = editor;
      const start = spotOf(event);
      isMoving.value = true;
      return (now) => {
        const { x, y } = spotOf(now);
        const { zoom } = editor.view;
        editor.look({ x: view.x - (x - start.x) / zoom, y: view.y - (y - start.y) / zoom, zoom });
      };
    }

    function onDown(event) {
      if (stroke) return;
      const isHand = event.button === 1 || (event.button === 0 && isHolding.value);
      if (!isHand && event.button !== 0) return;
      document.activeElement?.blur?.(); // a duration just typed counts from this cell on
      overlay.value.setPointerCapture(event.pointerId);
      stroke = { id: event.pointerId, move: isHand ? hand(event) : pen(cellAt(event)) };
    }
    function onMove(event) {
      if (stroke?.id === event.pointerId) stroke.move(event);
      hover.value = cellAt(event);
    }
    function onEnd(event) {
      if (stroke?.id !== event.pointerId) return;
      stroke = null;
      isMoving.value = false;
    }

    let turned = 0;
    function onWheel(event) {
      event.preventDefault();
      const factor = event.deltaMode === 0 ? 1 : LINE;
      const [x, y] = [event.deltaX * factor, event.deltaY * factor];
      if (event.ctrlKey || event.metaKey) {
        if (Math.sign(turned) !== Math.sign(y)) turned = 0;
        turned += y;
        if (Math.abs(turned) < ZOOM_WHEEL) return;
        editor.zoom(turned < 0 ? 1 : -1, spotOf(event));
        turned = 0;
      } else {
        const { view } = editor;
        const [right, down] = event.shiftKey && x === 0 ? [y, 0] : [x, y];
        editor.look({ ...view, x: view.x + right / view.zoom, y: view.y + down / view.zoom });
      }
      hover.value = cellAt(event);
    }

    /** Only above the map, elsewhere the space bar presses buttons. */
    function onKey(event) {
      if (event.code !== 'Space') return;
      if (event.type === 'keyup') {
        if (isHolding.value) event.preventDefault();
        isHolding.value = false;
      } else if (props.active && hover.value && !event.target.matches?.('input') && !document.querySelector('dialog[open]')) {
        event.preventDefault();
        isHolding.value = true;
      }
    }
    const release = () => (isHolding.value = false);

    // Drawing: once per frame at most, and again when an animation goes on

    let frame = 0;
    let timer;
    function request() {
      if (props.active && !frame) frame = requestAnimationFrame(draw);
    }
    function draw(time) {
      frame = 0;
      clearTimeout(timer);
      const { room, view, world } = editor;
      if (!props.active || !world || !room.width) return;
      const ratio = devicePixelRatio;
      const scale = view.zoom * ratio;
      for (const { value } of [canvas, overlay]) {
        const [width, height] = [Math.round(room.width * ratio), Math.round(room.height * ratio)];
        if (value.width !== width || value.height !== height) Object.assign(value, { width, height });
      }
      const place = { x: placeCells(view.x, world.cellWidth, scale), y: placeCells(view.y, world.cellHeight, scale) };
      const area = [place.x(0), place.y(0), place.x(world.width) - place.x(0), place.y(world.height) - place.y(0)];

      const context = canvas.value.getContext('2d');
      context.clearRect(0, 0, canvas.value.width, canvas.value.height);
      context.save();
      context.translate(area[0], area[1]);
      context.fillStyle = context.createPattern(checks, 'repeat');
      context.fillRect(0, 0, area[2], area[3]);
      context.restore();
      const wait = drawWorld(context, {
        world,
        tilesets: editor.tilesets,
        palette: editor.palette,
        view,
        scale,
        time,
        opacityOf: (layer) =>
          editor.isHidden(layer.id) ? 0 : (layer.opacity / 100) * (editor.fade && layer.id !== editor.layer.id ? FADED : 1),
      });
      if (wait < Infinity) timer = setTimeout(request, wait);
      drawOverlay(place, area, ratio);
    }

    function drawOverlay(place, [left, top, width, height], ratio) {
      const { world } = editor;
      const element = overlay.value;
      const context = element.getContext('2d');
      context.clearRect(0, 0, element.width, element.height);
      if (editor.grid) {
        const line = Math.max(1, Math.round(ratio));
        context.fillStyle = '#10122a24';
        for (let x = 0; x <= world.width; x++) {
          const at = place.x(x);
          if (at >= 0 && at <= element.width) context.fillRect(at, top, line, height);
        }
        for (let y = 0; y <= world.height; y++) {
          const at = place.y(y);
          if (at >= 0 && at <= element.height) context.fillRect(left, at, width, line);
        }
      }
      if (hover.value && !isHolding.value && !isMoving.value && contains(world, hover.value)) {
        const { x, y } = hover.value;
        const box = [place.x(x), place.y(y), place.x(x + 1) - place.x(x), place.y(y + 1) - place.y(y)];
        for (const [color, thick] of [['#262a52', 6], ['#ffc64a', 3]]) {
          context.strokeStyle = color;
          context.lineWidth = thick * ratio;
          context.strokeRect(...box);
        }
      }
    }

    const observer = new ResizeObserver(([{ contentRect }]) => {
      const { width, height } = contentRect;
      if (width && height) editor.room = { width, height };
    });
    watch(
      () => [
        props.active, editor.world, editor.layer, editor.tilesets, editor.palette, editor.view, editor.room, editor.grid,
        editor.fade, editor.world?.layers.map((layer) => editor.isHidden(layer.id)).join(), hover.value, isHolding.value, isMoving.value,
      ],
      request,
    );
    onMounted(() => {
      observer.observe(space.value);
      space.value.addEventListener('wheel', onWheel, { passive: false });
      addEventListener('keydown', onKey);
      addEventListener('keyup', onKey);
      addEventListener('blur', release);
      request();
    });
    onBeforeUnmount(() => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      removeEventListener('keydown', onKey);
      removeEventListener('keyup', onKey);
      removeEventListener('blur', release);
    });

    const cursor = computed(() => ({ movable: isHolding.value, moving: isMoving.value }));
    return { space, canvas, overlay, cursor, hover, onDown, onMove, onEnd };
  },
  template: `
    <div ref="space" class="panel map">
      <canvas ref="canvas"></canvas>
      <canvas ref="overlay" class="map-overlay" :class="cursor" aria-label="Karte der Welt"
        @pointerdown="onDown" @pointermove="onMove" @pointerleave="hover = null" @pointerup="onEnd" @pointercancel="onEnd"
        @lostpointercapture="onEnd" @mousedown.middle.prevent></canvas>
    </div>`,
};

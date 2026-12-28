// The painting area: shows the tile or motif large and turns pointer strokes into changes.
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watchEffect } from '../vendor/vue.esm-browser.prod.js';
import { contains, drawLine, drawRect, fill, paste, rectBetween } from '../domain/paint.js';
import { useEditor } from './editor.js';
import { putPicture } from './pictures.js';

/** From this scale on a line separates the pixels. */
const GRID_SCALE = 12;

export const PaintArea = {
  setup() {
    const editor = useEditor();
    const space = ref(null);
    const canvas = ref(null);
    const overlay = ref(null);
    const room = ref({ width: 0, height: 0 });
    /** The image while a stroke is being drawn. */
    const working = shallowRef(null);
    /** Selection while it is being drawn or moved. */
    const frame = shallowRef(null);
    const hover = shallowRef(null);

    const image = computed(() => working.value ?? editor.image);
    /** Screen pixels per pixel: whole numbers, half steps for large images. */
    const scale = computed(() => {
      const fit = Math.min(room.value.width / image.value.width, room.value.height / image.value.height);
      return fit < 1 ? fit : fit < 3 ? Math.floor(fit * 2) / 2 : Math.floor(fit);
    });
    const size = computed(() => ({
      width: `${image.value.width * scale.value}px`,
      height: `${image.value.height * scale.value}px`,
      '--dot': `${scale.value}px`,
    }));

    /** The running stroke: what happens on moving and at the end. */
    let stroke = null;

    const pointOf = (event) => {
      const box = overlay.value.getBoundingClientRect();
      return {
        x: Math.floor((event.clientX - box.left) / scale.value),
        y: Math.floor((event.clientY - box.top) / scale.value),
      };
    };
    const inside = (rect, { x, y }) =>
      rect && x >= rect.x && y >= rect.y && x < rect.x + rect.width && y < rect.y + rect.height;

    function pick(point) {
      const { width, pixels } = editor.image;
      if (contains(editor.image, point)) editor.slot = pixels[point.y * width + point.x];
    }

    const strokes = {
      pen(start) {
        let last = start;
        const paint = (points) => (working.value = drawLine(image.value, points, editor.slot));
        paint([start]);
        return {
          move(event) {
            const events = event.getCoalescedEvents?.() ?? [];
            const points = (events.length ? events : [event]).map(pointOf);
            paint([last, ...points]);
            last = points.at(-1);
          },
        };
      },
      fill(start) {
        editor.setPixels(fill(editor.image, start, editor.slot).pixels);
        return {};
      },
      line(start) {
        const move = (event) => (working.value = drawLine(editor.image, [start, pointOf(event)], editor.slot));
        return { start: move, move };
      },
      rectangle(start) {
        let end = start;
        const paint = (outline) =>
          (working.value = drawRect(editor.image, rectBetween(start, end), editor.slot, outline));
        const move = (event) => {
          end = pointOf(event);
          paint(event.shiftKey);
        };
        return { start: move, move, shift: paint };
      },
      picker(start) {
        pick(start);
        return { move: (event) => pick(pointOf(event)) };
      },
      select(start) {
        const area = inside(editor.selection, start) ? editor.lift() : null;
        if (area) {
          return {
            move(event) {
              const { x, y } = pointOf(event);
              frame.value = { ...area, x: area.x + x - start.x, y: area.y + y - start.y };
              working.value = paste(area.base, area.piece, frame.value);
            },
            end: () => frame.value && editor.drop(frame.value),
          };
        }
        editor.selection = null;
        const limit = (value, count) => Math.max(0, Math.min(count - 1, value));
        return {
          move(event) {
            const { x, y } = pointOf(event);
            const { width, height } = editor.image;
            frame.value = rectBetween(start, { x: limit(x, width), y: limit(y, height) });
          },
          end: () => (editor.selection = frame.value),
        };
      },
    };

    function onDown(event) {
      if (event.button !== 0 || stroke) return;
      const start = pointOf(event);
      if (!contains(editor.image, start)) return;
      overlay.value.setPointerCapture(event.pointerId);
      stroke = { id: event.pointerId, ...strokes[event.altKey ? 'picker' : editor.tool](start) };
      editor.drawing = true;
      stroke.start?.(event);
    }
    function onMove(event) {
      if (stroke?.id === event.pointerId) stroke.move?.(event);
      hover.value = pointOf(event);
    }
    function onEnd(event) {
      if (stroke?.id !== event.pointerId) return;
      const { end } = stroke;
      const result = working.value;
      stroke = null;
      if (end) end();
      else if (result) editor.setPixels(result.pixels);
      working.value = null;
      frame.value = null;
      editor.drawing = false;
    }
    const onShift = (event) => event.key === 'Shift' && stroke?.shift?.(event.type === 'keydown');

    function drawOverlay() {
      const { width, height } = image.value;
      const dot = scale.value;
      const ratio = devicePixelRatio;
      const element = overlay.value;
      element.width = Math.round(width * dot * ratio);
      element.height = Math.round(height * dot * ratio);
      const context = element.getContext('2d');
      context.scale(ratio, ratio);
      if (dot > GRID_SCALE) {
        context.fillStyle = '#10122a20';
        for (let x = 1; x < width; x++) context.fillRect(x * dot, 0, 1, height * dot);
        for (let y = 1; y < height; y++) context.fillRect(0, y * dot, width * dot, 1);
      }
      if (editor.motif) {
        const { tileWidth, tileHeight } = editor.tileset;
        context.fillStyle = '#ffc64a';
        for (let x = tileWidth; x < width; x += tileWidth) {
          for (let y = 0; y < height * dot; y += 12) context.fillRect(x * dot - 1, y, 3, 7);
        }
        for (let y = tileHeight; y < height; y += tileHeight) {
          for (let x = 0; x < width * dot; x += 12) context.fillRect(x, y * dot - 1, 7, 3);
        }
      }
      const outline = (rect, dash) => {
        const box = [rect.x * dot + 1, rect.y * dot + 1, rect.width * dot - 2, rect.height * dot - 2];
        context.lineWidth = 2;
        context.setLineDash([]);
        context.strokeStyle = '#ffffff';
        context.strokeRect(...box);
        context.setLineDash(dash);
        context.strokeStyle = '#262a52';
        context.strokeRect(...box);
      };
      const area = frame.value ?? editor.selection;
      if (area) outline(area, [6, 6]);
      if (hover.value && dot >= 4 && !stroke && editor.tool !== 'select' && contains(image.value, hover.value)) {
        outline({ ...hover.value, width: 1, height: 1 }, []);
      }
    }

    const observer = new ResizeObserver(([{ contentRect }]) => {
      room.value = { width: contentRect.width, height: contentRect.height };
    });
    onMounted(() => {
      observer.observe(space.value);
      watchEffect(() => room.value.width && putPicture(canvas.value.getContext('2d'), image.value, editor.palette), { flush: 'post' });
      watchEffect(() => room.value.width && drawOverlay(), { flush: 'post' });
      addEventListener('keydown', onShift);
      addEventListener('keyup', onShift);
    });
    onBeforeUnmount(() => {
      observer.disconnect();
      removeEventListener('keydown', onShift);
      removeEventListener('keyup', onShift);
      editor.drawing = false;
    });

    const movable = computed(() => editor.tool === 'select' && hover.value && inside(editor.selection, hover.value));
    return { editor, space, canvas, overlay, image, size, hover, movable, onDown, onMove, onEnd };
  },
  template: `
    <div ref="space" class="paint-space">
      <div class="panel paint-sheet" :style="size">
        <canvas ref="canvas" :width="image.width" :height="image.height"></canvas>
        <canvas ref="overlay" class="paint-overlay" :class="{ movable }" aria-label="Malfläche"
          @pointerdown="onDown" @pointermove="onMove" @pointerleave="hover = null"
          @pointerup="onEnd" @pointercancel="onEnd" @lostpointercapture="onEnd"></canvas>
      </div>
    </div>`,
};

// The living landscape behind the start screen.
import { onBeforeUnmount, onMounted, ref } from '../vendor/vue.esm-browser.prod.js';
import { createBackground } from './landscape.js';

const FRAME = 125; // ms; coarse steps suit the pixel look and save battery

export const LandscapeBackdrop = {
  setup() {
    const canvas = ref(null);
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    /** @type {ReturnType<typeof createBackground>} */
    let draw;
    let timer = 0;
    const paint = () => draw(canvas.value.getContext('2d'), calm.matches ? 0 : performance.now());

    function resize() {
      const { clientWidth, clientHeight } = canvas.value;
      const scale = Math.max(2, Math.round(clientWidth / 480));
      const width = Math.ceil(clientWidth / scale);
      const height = Math.ceil(clientHeight / scale);
      if (!width || !height || (draw && canvas.value.width === width && canvas.value.height === height)) return;
      canvas.value.width = width;
      canvas.value.height = height;
      draw = createBackground(width, height);
      paint();
    }
    function run() {
      clearInterval(timer);
      if (draw) paint();
      if (!calm.matches && !document.hidden) timer = window.setInterval(paint, FRAME);
    }
    const observer = new ResizeObserver(resize);
    onMounted(() => {
      resize();
      observer.observe(canvas.value);
      run();
      calm.addEventListener('change', run);
      document.addEventListener('visibilitychange', run);
    });
    onBeforeUnmount(() => {
      clearInterval(timer);
      observer.disconnect();
      calm.removeEventListener('change', run);
      document.removeEventListener('visibilitychange', run);
    });
    return { canvas };
  },
  template: `<canvas ref="canvas" class="backdrop" aria-hidden="true"></canvas>`,
};

// Shows the chosen tile in a small scene, animated together with its successors.
import { computed, onBeforeUnmount, onMounted, ref, watchEffect } from '../vendor/vue.esm-browser.prod.js';
import { tileImage } from '../domain/tileset.js';
import { RpgButton, TilePicture } from './base.js';
import { useEditor } from './editor.js';
import { createScene, toCanvas } from './pictures.js';
import { animationText } from './texts.js';

/** Time of one animation step in ms (decision 0031). */
const STEP = 250;
/** Where the tile stands in the scene: middle of its lower edge. */
const PLACES = { world: { x: 44, y: 35 }, character: { x: 44, y: 52 } };

export const TilePreview = {
  components: { RpgButton, TilePicture },
  setup() {
    const editor = useEditor();
    const canvas = ref(null);
    const scene = createScene();
    const ticks = ref(0);
    const timer = setInterval(() => ticks.value++, STEP);
    onBeforeUnmount(() => clearInterval(timer));

    const steps = computed(() => {
      const { start, count } = editor.animated;
      return editor.tileset.tiles.slice(start, start + count);
    });
    const pictures = computed(() => steps.value.map((tile) => toCanvas(tileImage(tile, editor.tileset), editor.palette)));
    const now = computed(() => ticks.value % steps.value.length);
    onMounted(() =>
      watchEffect(() => {
        const context = canvas.value.getContext('2d');
        const picture = pictures.value[now.value];
        const { x, y } = PLACES[editor.tileset.usage];
        context.drawImage(scene, 0, 0);
        context.drawImage(picture, x - Math.ceil(picture.width / 2), y - picture.height);
      }),
    );
    const scale = computed(() => {
      const { tileWidth, tileHeight } = editor.tileset;
      const box = steps.value.length > 4 ? 27 : 56;
      return Math.min(box / tileWidth, box / tileHeight);
    });
    return { editor, canvas, scene, steps, scale, animationText };
  },
  template: `
    <section>
      <h3>So sieht es im Spiel aus</h3>
      <canvas ref="canvas" class="scene" :width="scene.width" :height="scene.height"></canvas>
      <div class="row">
        <h3>Animation</h3>
        <span class="space"></span>
        <RpgButton aria-label="Ein Tile weniger" :disabled="editor.animated.count <= 1" @click="editor.animate(editor.animated.count - 1)">−</RpgButton>
        <output class="count">{{ editor.animated.count }}</output>
        <RpgButton aria-label="Ein Tile mehr" :disabled="editor.animated.count >= editor.maxAnimation" @click="editor.animate(editor.animated.count + 1)">+</RpgButton>
      </div>
      <div class="steps">
        <TilePicture v-for="tile in steps" :key="tile.id" :pixels="tile.pixels" :width="editor.tileset.tileWidth"
          :height="editor.tileset.tileHeight" :palette="editor.palette" :scale="scale"/>
      </div>
      <p class="muted">{{ animationText(editor.animated.count) }}</p>
    </section>`,
};

// The running game over the whole window: test run and playing. Mechanisms: docs/architecture/game-view.md
import { nextTick, onBeforeUnmount, onMounted, ref, shallowRef } from '../vendor/vue.esm-browser.prod.js';
import { followView, playZoom } from '../domain/camera.js';
import { RELEASED, directionAt, press, release, settle, wantedOf } from '../domain/controls.js';
import { cellsOf, hasSetOff, isStanding, placeOf } from '../domain/movement.js';
import { advancePlay, beginPlay, darknessOf, interact, speechOf } from '../domain/play.js';
import { RpgButton } from './base.js';
import { darken, drawScene, shownOf } from './game-scene.js';
import { newSeed } from './store.js';
import { drawBlocked } from './world-canvas.js';

/** Longest time a frame may count, in seconds: after a hitch the game goes on instead of jumping. */
const LONGEST_FRAME = 0.1;
/** Half the side of the middle of the cross that means no direction. */
const DEAD = 14;

/** @type {Record<string, import('../domain/movement.js').Direction>} */
const KEYS = {
  ArrowUp: 'up', ArrowRight: 'right', ArrowDown: 'down', ArrowLeft: 'left',
  KeyW: 'up', KeyD: 'right', KeyS: 'down', KeyA: 'left',
};
/** The same as the button A. */
const SPEAK = ['Space', 'Enter', 'NumpadEnter'];
/** Milliseconds that a question is seen before it can be answered: who closes texts quickly must not answer by accident. */
const READING = 200;
/** Source of directions beside the keys. */
const CROSS = 'cross';
/** Cells of the cross, row by row. */
const ARROWS = [null, ['up', '↑'], null, ['left', '←'], ['middle', ''], ['right', '→'], null, ['down', '↓'], null];

/** Emits: leave, progress(play). It keeps the game, start and resumed play it began with. */
export const GameView = {
  components: { RpgButton },
  props: {
    game: { type: Object, required: true }, start: { type: Object, required: true }, resumed: { type: Object, default: null }, isTest: Boolean,
  },
  emits: ['leave', 'progress'],
  setup(props, { emit }) {
    const { game, start } = props;
    const canvas = ref(null);
    const head = ref(null);
    const showsBlocked = ref(false);
    const usesTouch = ref(matchMedia('(pointer: coarse)').matches);

    /** @type {import('../domain/play.js').Play} */
    let play = props.resumed ?? beginPlay(game, start, newSeed());
    const worldOf = ({ worldId }) => game.worlds.find(({ id }) => id === worldId);
    /** Of the player; a portal changes it. Shallow as everything of the game. */
    const shownWorld = shallowRef(worldOf(play));
    /** What the text box shows; null: it is closed. */
    const speech = shallowRef(speechOf(game, play));
    /** Index of the answer that A takes. */
    const chosen = ref(0);
    const answers = ref(null);
    let askedAt = performance.now();
    function set(next) {
      if (next.worldId !== play.worldId) shownWorld.value = worldOf(next);
      // An open text stands still: the play stays the same
      if (next !== play) {
        speech.value = speechOf(game, next);
        chosen.value = 0;
        askedAt = performance.now();
      }
      play = next;
      emit('progress', play);
    }
    /** The button A. */
    function speak() {
      if (speech.value?.answers.length) answer(chosen.value);
      else set(interact(game, play));
    }
    /** @param {number} index */
    function answer(index) {
      if (performance.now() - askedAt >= READING) set(interact(game, play, speech.value.answers[index].id));
    }
    /** @param {1|-1} way */
    function choose(way) {
      const { length } = speech.value.answers;
      chosen.value = (chosen.value + way + length) % length;
      const isFocused = answers.value?.contains(document.activeElement);
      if (isFocused) nextTick(() => answers.value?.children[chosen.value]?.focus());
    }
    /** Milliseconds of the game; stands still with it. */
    let time = 0;

    // Input

    let controls = RELEASED;
    /** Finger on the cross and its direction. */
    let finger = null;
    const steered = ref(null);

    function onKey(event) {
      if (event.key === 'Meta') letGo(); // macOS does not report keys released meanwhile
      if (document.querySelector('dialog[open]')) return;
      if (event.key === 'Escape' && props.isTest) {
        if (!event.repeat) emit('leave');
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const isAsked = Boolean(speech.value?.answers.length);
      if (SPEAK.includes(event.code) && (!event.target.closest?.('button') || event.target.closest('.answers'))) {
        event.preventDefault();
        if (!event.repeat) speak();
        return;
      }
      const direction = KEYS[event.code];
      if (!direction) return;
      event.preventDefault();
      if (finger === null) usesTouch.value = false;
      if (isAsked) {
        // Such a press must not steer afterwards
        if (!event.repeat && (direction === 'up' || direction === 'down')) choose(direction === 'up' ? -1 : 1);
        return;
      }
      if (!event.repeat) controls = press(controls, event.code, direction);
    }
    function onKeyUp(event) {
      if (event.key === 'Meta') letGo();
      if (SPEAK.includes(event.code) && event.target.closest?.('.answers')) event.preventDefault(); // else some browsers click
      controls = release(controls, event.code);
    }
    /** The cross stays as long as it is in use, also by a mouse. */
    function onPointer(event) {
      if (finger === null && !event.target.closest('.pad, .speak')) usesTouch.value = event.pointerType !== 'mouse';
      if (!speech.value || event.button !== 0) return;
      const button = event.target.closest('button');
      if (button && !button.closest('.answers')) return;
      event.stopPropagation(); // the press that closes the text or chooses does nothing else
      // On pressing, not on the click: that never comes from a second finger
      if (button) answer([...button.parentElement.children].indexOf(button));
      else if (!speech.value.answers.length) speak();
    }
    /** From assistive technology only: pointers and keys have chosen already. */
    const onAnswerClick = (event, index) => event.detail === 0 && answer(index);
    /** A button clicked with the mouse must not take the space bar. */
    const onClick = (event) => event.detail > 0 && document.activeElement?.blur();

    function steer(direction) {
      if (direction === steered.value) return;
      controls = direction ? press(controls, CROSS, direction) : release(controls, CROSS);
      steered.value = direction;
    }
    function onPadDown(event) {
      if (finger !== null) return;
      finger = event.pointerId;
      event.currentTarget.setPointerCapture(finger);
      onPadMove(event);
    }
    function onPadMove(event) {
      if (event.pointerId !== finger) return;
      const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
      steer(directionAt(event.clientX - left - width / 2, event.clientY - top - height / 2, DEAD));
    }
    function onPadEnd(event) {
      if (event.pointerId !== finger) return;
      finger = null;
      steer(null);
    }
    /** Another window or app is in front: its keys are not seen here any more. */
    function letGo() {
      finger = null;
      steered.value = null;
      controls = RELEASED;
    }

    // Loop

    let frame = 0;
    /** @type {number|undefined} */
    let last;
    function run(now) {
      frame = requestAnimationFrame(run);
      const seconds = Math.min(LONGEST_FRAME, Math.max(0, now - (last ?? now)) / 1000);
      last = now;
      time += seconds * 1000;
      const before = play.mover;
      set(advancePlay(game, play, wantedOf(controls), seconds));
      // A press during a text or a movement that nobody steers has no effect
      if (play.text !== null || !play.mover.step || hasSetOff(before, play.mover)) controls = settle(controls);
      draw();
    }
    function onVisibility() {
      cancelAnimationFrame(frame);
      last = undefined;
      if (document.hidden) letGo();
      else frame = requestAnimationFrame(run);
    }

    function draw() {
      const { clientWidth, clientHeight } = canvas.value;
      if (!clientWidth || !clientHeight) return;
      const ratio = devicePixelRatio;
      const room = { width: Math.round(clientWidth * ratio), height: Math.round(clientHeight * ratio) };
      if (canvas.value.width !== room.width || canvas.value.height !== room.height) Object.assign(canvas.value, room);

      const world = shownWorld.value;
      const { cellWidth, cellHeight } = world;
      const zoom = Math.max(1, Math.round(playZoom({ width: clientWidth, height: clientHeight }, cellHeight) * ratio));
      // On whole canvas pixels, so that figure and ground do not tremble against each other
      const whole = (value) => Math.round(value * zoom) / zoom;
      const { mover, rest } = play;
      const place = placeOf(mover, rest);
      const figure = {
        x: whole(place.x * cellWidth), y: whole(place.y * cellHeight), facing: mover.facing,
        walked: isStanding(mover) ? null : mover.walked,
      };
      const covered = head.value ? Math.min(head.value.getBoundingClientRect().bottom * ratio, room.height / 2) : 0;
      const size = { width: world.width * cellWidth, height: world.height * cellHeight };
      const middle = { x: figure.x + cellWidth / 2, y: figure.y + cellHeight / 2 };
      const { x, y } = followView(middle, zoom, room, size, covered);
      const view = { x: whole(x), y: whole(y), zoom };

      const context = canvas.value.getContext('2d', { alpha: false });
      const states = play.worlds[world.id];
      drawScene(context, { game, world, view, figure, things: shownOf(game, world, states, rest), time });
      if (showsBlocked.value) {
        const blocked = world.blocked.slice();
        for (const thing of Object.values(states)) if (!thing.isWalkable) for (const cell of cellsOf(thing)) blocked[cell.y * world.width + cell.x] = 1;
        drawBlocked(context, { world: { ...world, blocked }, view, scale: zoom });
      }
      darken(context, darknessOf(play));
    }

    onMounted(() => {
      document.activeElement?.blur(); // the button that led here
      addEventListener('keydown', onKey);
      addEventListener('keyup', onKeyUp);
      addEventListener('blur', letGo);
      document.addEventListener('visibilitychange', onVisibility);
      frame = requestAnimationFrame(run);
    });
    onBeforeUnmount(() => {
      cancelAnimationFrame(frame);
      removeEventListener('keydown', onKey);
      removeEventListener('keyup', onKeyUp);
      removeEventListener('blur', letGo);
      document.removeEventListener('visibilitychange', onVisibility);
    });

    return {
      canvas, head, world: shownWorld, showsBlocked, usesTouch, steered, ARROWS, onPointer, onPadDown, onPadMove, onPadEnd, onClick,
      speech, chosen, answers, onAnswerClick, speak,
      restart: () => set(beginPlay(game, start, newSeed())),
    };
  },
  template: `
    <main class="game" @pointerdown.capture="onPointer" @click="onClick" @contextmenu.prevent>
      <canvas ref="canvas" :aria-label="'Karte von ' + world.name"></canvas>
      <header v-if="isTest" ref="head" class="panel row bar game-head">
        <RpgButton title="Zurück zum Editor (Esc)" @click="$emit('leave')">‹ Editor</RpgButton>
        <h2>{{ world.name }}</h2>
        <span class="muted">Testlauf</span>
        <span class="space"></span>
        <span class="muted keys">Pfeiltasten oder WASD: laufen &nbsp; Leertaste: ansprechen &nbsp; Esc: zurück</span>
        <RpgButton :gold="showsBlocked" :aria-pressed="showsBlocked" @click="showsBlocked = !showsBlocked">Begehbarkeit zeigen</RpgButton>
        <RpgButton title="Zurück zum Startpunkt" @click="restart">Von vorn</RpgButton>
      </header>
      <RpgButton v-else class="game-back" @click="$emit('leave')">‹ Spiele</RpgButton>
      <div v-if="usesTouch" class="pad" :class="{ away: speech }" aria-hidden="true" @pointerdown="onPadDown" @pointermove="onPadMove" @pointerup="onPadEnd"
        @pointercancel="onPadEnd" @lostpointercapture="onPadEnd">
        <template v-for="(arrow, index) in ARROWS" :key="index">
          <b v-if="arrow" :class="{ on: arrow[0] === steered }">{{ arrow[1] }}</b><span v-else></span>
        </template>
      </div>
      <b v-if="usesTouch" class="speak" :class="{ away: speech }" aria-hidden="true" @pointerdown="speak">A</b>
      <div class="speech" :class="{ away: !speech }">
        <div v-if="speech?.answers.length" :key="speech.answers[0].id + speech.text" ref="answers" class="panel answers" role="group" aria-label="Antworten">
          <button v-for="({ id, text }, index) in speech.answers" :key="id" type="button" :class="{ on: index === chosen }"
            @focus="chosen = index" @click="onAnswerClick($event, index)">{{ text }}</button>
        </div>
        <div class="panel say" role="status">
          <b v-if="speech?.name" class="speaker">{{ speech.name }}</b>{{ speech?.text }}<i v-if="!speech?.answers.length"></i>
        </div>
      </div>
    </main>`,
};

// The running game over the whole window: test run and playing. Mechanisms: docs/architecture/game-view.md
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from '../vendor/vue.esm-browser.prod.js';
import { followView, playZoom } from '../domain/camera.js';
import { RELEASED, directionAt, press, release, settle, wantedOf } from '../domain/controls.js';
import { bagOf, textOf } from '../domain/item.js';
import { movesStanding } from '../domain/actor.js';
import { cellsOf, hasSetOff, isJumping, isStanding, placeOf } from '../domain/movement.js';
import { advancePlay, darknessOf, interact, speechOf } from '../domain/play.js';
import { BagWindow } from './bag.js';
import { RpgButton } from './base.js';
import { darken, drawScene, shownOf } from './game-scene.js';
import { PixelIcon } from './icons.js';
import { createGameSound } from './game-sound.js';
import { SpeechBox } from './speech-box.js';
import { BagButton, SoundButton, TouchCross, TouchSpeak } from './touch-buttons.js';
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
/** Buttons that only choose: the button A takes what is chosen. */
const CHOICES = '.answers, .bag';
const BAG_HINT = 'Tasche öffnen oder schließen (I)';
/** Source of directions beside the keys. */
const CROSS = 'cross';

/** Emits: leave, progress(play) and in the test run mark, marks, restart. It keeps the game it began with. For its parent: replace(play) goes on elsewhere. */
export const GameView = {
  components: { BagButton, BagWindow, PixelIcon, RpgButton, SoundButton, SpeechBox, TouchCross, TouchSpeak },
  props: {
    game: { type: Object, required: true },
    /** Where it begins or goes on. */
    initial: { type: Object, required: true },
    isTest: Boolean, isPaused: Boolean,
    /** Number of bookmarks. */
    marks: { type: Number, default: 0 },
  },
  emits: ['leave', 'progress', 'mark', 'marks', 'restart'],
  setup(props, { emit }) {
    const { game } = props;
    const canvas = ref(null);
    const head = ref(null);
    const showsBlocked = ref(false);
    const usesTouch = ref(matchMedia('(pointer: coarse)').matches);

    /** @type {import('../domain/play.js').Play} */
    let play = props.initial;
    const worldOf = ({ worldId }) => game.worlds.find(({ id }) => id === worldId);
    /** Of the player; a portal changes it. Shallow as everything of the game. */
    const shownWorld = shallowRef(worldOf(play));
    /** What the game says; null: nothing. */
    const speech = shallowRef(speechOf(play));
    /** The text box; it turns the parts of a long text. */
    const box = ref(null);
    const sound = createGameSound(game);
    function set(next) {
      if (next.worldId !== play.worldId) shownWorld.value = worldOf(next);
      // An open text stands still: the play stays the same
      if (next !== play) {
        speech.value = speechOf(next);
        sound.follow(next);
      }
      play = next;
      emit('progress', play);
    }
    /** What is in the open bag, see bagOf; null: it is closed. The game stands still meanwhile, so nothing in it changes. */
    const bag = shallowRef(null);
    const bagWindow = ref(null);
    const chosen = ref(0);
    /** What the text box shows; null: it is closed. */
    const shown = computed(() => {
      if (!bag.value) return speech.value;
      const entry = bag.value[chosen.value];
      return { text: entry ? textOf(entry.item) : 'Die Tasche ist leer.', answers: [] };
    });
    function toggleBag() {
      if (bag.value) bag.value = null;
      else if (game.items.length && play.text === null && play.passage === null) {
        document.activeElement?.blur(); // the space bar turns the text now
        chosen.value = 0;
        bag.value = bagOf(game, play.items);
      }
    }
    /** The button A. */
    function speak() {
      if (shown.value) box.value.press();
      else set(interact(game, play));
    }
    /** The text was read to its end. @param {string} [answerId] */
    function onDone(answerId) {
      if (bag.value) bag.value = null;
      else set(interact(game, play, answerId));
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
      if (event.key === 'Escape' && (bag.value || props.isTest)) {
        if (event.repeat) return;
        if (bag.value) toggleBag();
        else emit('leave');
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.code === 'KeyI') {
        if (!event.repeat) toggleBag();
        return;
      }
      if (SPEAK.includes(event.code) && (!event.target.closest?.('button') || event.target.closest(CHOICES))) {
        event.preventDefault();
        if (!event.repeat) speak();
        return;
      }
      const direction = KEYS[event.code];
      if (!direction) return;
      event.preventDefault();
      if (finger === null) usesTouch.value = false;
      if (bag.value) {
        // A direction still held from walking does not choose
        if (!event.repeat || !controls.held.some(({ source }) => source === event.code)) bagWindow.value.move(direction);
        return;
      }
      if (box.value.asks) {
        // Such a press must not steer afterwards
        if (!event.repeat && (direction === 'up' || direction === 'down')) box.value.choose(direction === 'up' ? -1 : 1);
        return;
      }
      if (!event.repeat) controls = press(controls, event.code, direction);
    }
    function onKeyUp(event) {
      if (event.key === 'Meta') letGo();
      if (SPEAK.includes(event.code) && event.target.closest?.(CHOICES)) event.preventDefault(); // else some browsers click
      controls = release(controls, event.code);
    }
    /** The cross stays as long as it is in use, also by a mouse. */
    function onPointer(event) {
      if (finger === null && !event.target.closest('.pad, .speak')) usesTouch.value = event.pointerType !== 'mouse';
      if (!shown.value || event.button !== 0 || event.target.closest('.bag')) return;
      const button = event.target.closest('button');
      if (button && !button.closest('.answers')) return;
      event.stopPropagation(); // the press that turns or closes the text or chooses does nothing else
      // On pressing, not on the click: that never comes from a second finger
      if (button) box.value.take([...button.parentElement.children].indexOf(button));
      else if (!box.value.asks) speak();
    }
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
      if (!bag.value && !props.isPaused) set(advancePlay(game, play, wantedOf(controls), seconds));
      // A press during a text or a movement that nobody steers has no effect
      if (shown.value || !play.mover.step || hasSetOff(before, play.mover)) controls = settle(controls);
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
      const { mover, look, rest } = play;
      const place = placeOf(mover, rest);
      const figure = {
        x: whole(place.x * cellWidth), y: whole(place.y * cellHeight), facing: mover.facing, look, isJumping: isJumping(mover),
        walked: isStanding(mover) && !movesStanding(game.actors.find(({ id }) => id === game.playerId), look) ? null : mover.walked,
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
      sound.follow(play);
      frame = requestAnimationFrame(run);
    });
    onBeforeUnmount(() => {
      sound.stop();
      cancelAnimationFrame(frame);
      removeEventListener('keydown', onKey);
      removeEventListener('keyup', onKeyUp);
      removeEventListener('blur', letGo);
      document.removeEventListener('visibilitychange', onVisibility);
    });

    return {
      canvas, head, world: shownWorld, showsBlocked, usesTouch, steered, onPointer, onPadDown, onPadMove, onPadEnd, onClick,
      shown, box, onDone, speak, bag, bagWindow, chosen, toggleBag, BAG_HINT, isSoundOn: sound.isOn, toggleSound: sound.toggle,
      hasSound: sound.hasSound,
      hasBag: game.items.length > 0,
      replace(next) {
        bag.value = null;
        set(next);
      },
    };
  },
  template: `
    <main class="game" @pointerdown.capture="onPointer" @click="onClick" @contextmenu.prevent>
      <canvas ref="canvas" :aria-label="'Karte von ' + world.name"></canvas>
      <header v-if="isTest" ref="head" class="panel row bar game-head">
        <RpgButton title="Zurück zum Editor (Esc)" @click="$emit('leave')">‹ Editor</RpgButton>
        <h2>{{ world.name }}</h2>
        <span class="space"></span>
        <span class="muted keys">Pfeiltasten oder WASD: laufen &nbsp; Leertaste: ansprechen<template v-if="hasBag"> &nbsp; I: Tasche</template> &nbsp; Esc: zurück</span>
        <RpgButton v-if="hasBag" :gold="Boolean(bag)" :aria-pressed="Boolean(bag)" :title="BAG_HINT" :disabled="Boolean(shown && !bag)" @click="toggleBag"><PixelIcon name="bag"/>Tasche</RpgButton>
        <SoundButton v-if="hasSound" :is-on="isSoundOn" @click="toggleSound"/>
        <RpgButton :gold="showsBlocked" :aria-pressed="showsBlocked" @click="showsBlocked = !showsBlocked">Begehbarkeit zeigen</RpgButton>
        <RpgButton title="Diesen Stand merken, um später hierher zurückzukehren" @click="$emit('mark')">Merken</RpgButton>
        <RpgButton :disabled="!marks" :title="marks ? 'Zu einem gemerkten Stand zurückkehren' : 'Noch nichts gemerkt'" @click="$emit('marks')">Merkpunkte<template v-if="marks"> ({{ marks }})</template></RpgButton>
        <RpgButton title="Zurück zum Startpunkt" @click="$emit('restart')">Von vorn</RpgButton>
      </header>
      <div v-else class="game-buttons">
        <RpgButton @click="$emit('leave')">‹ Spiele</RpgButton>
        <BagButton v-if="hasBag" :game="game" :is-open="Boolean(bag)" :title="BAG_HINT" :disabled="Boolean(shown && !bag)" @click="toggleBag"/>
        <SoundButton v-if="hasSound" :is-on="isSoundOn" @click="toggleSound"/>
      </div>
      <TouchCross v-if="usesTouch" :game="game" :steered="steered" :class="{ away: shown }" @pointerdown="onPadDown" @pointermove="onPadMove" @pointerup="onPadEnd"
        @pointercancel="onPadEnd" @lostpointercapture="onPadEnd"/>
      <TouchSpeak v-if="usesTouch" :game="game" :class="{ away: shown }" @pointerdown="speak"/>
      <SpeechBox ref="box" :game="game" :speech="shown" @done="onDone">
        <template #default="size"><BagWindow v-if="bag" ref="bagWindow" :game="game" :content="bag" :chosen="chosen" v-bind="size" @choose="chosen = $event"/></template>
      </SpeechBox>
    </main>`,
};

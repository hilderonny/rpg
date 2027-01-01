// What is heard of a running game. Mechanisms: docs/architecture/sound.md
import { ref } from '../vendor/vue.esm-browser.prod.js';
import { songOf } from '../domain/sound.js';
import { isSoundOn, storeSoundOn } from '../storage/settings.js';
import { playSong, playSound, prepareSound } from './synth.js';

/** @param {import('../domain/game.js').Game} game */
export function createGameSound(game) {
  const isOn = ref(isSoundOn());
  const hasSound = game.sounds.length + game.songs.length > 0;
  if (hasSound) prepareSound();
  /** @type {import('../domain/game.js').Song|null} */
  let wanted = null;
  /** @type {{ song: typeof wanted, tune: ReturnType<typeof playSong>|null }} */
  let current = { song: null, tune: null };
  function update() {
    const song = isOn.value ? wanted : null;
    if (song === current.song) return;
    current.tune?.stop();
    current = { song, tune: song && playSong(song) };
  }
  return {
    isOn, hasSound,
    /** Called once for each new state of the game. @param {import('../domain/play.js').Play} play */
    follow(play) {
      wanted = songOf(game, play);
      update();
      if (!isOn.value) return;
      for (const id of play.sounds) {
        const sound = game.sounds.find((entry) => entry.id === id);
        if (sound) playSound(sound);
      }
    },
    toggle() {
      isOn.value = !isOn.value;
      storeSoundOn(isOn.value);
      update();
    },
    stop() {
      wanted = null;
      update();
    },
  };
}

// Small settings of this device, which belong to no game. The origin is shared with other projects, so the keys have a prefix.

const SOUND = 'rpg-sound';

/** Without storage, as in some private windows, the sound is on. */
export function isSoundOn() {
  try {
    return localStorage.getItem(SOUND) !== 'off';
  } catch {
    return true;
  }
}
/** @param {boolean} isOn */
export function storeSoundOn(isOn) {
  try {
    localStorage.setItem(SOUND, isOn ? 'on' : 'off');
  } catch {
    // It counts until the page is closed
  }
}

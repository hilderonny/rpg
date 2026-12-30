// Keyboard and clipboard of the tileset editor.
import { onBeforeUnmount, onMounted } from '../vendor/vue.esm-browser.prod.js';
import { toSlots } from '../domain/palette.js';
import { readPixels } from './pictures.js';
import { TOOLS } from './tool-bar.js';

/** @param {import('./editor.js').Editor} editor @param {() => boolean} isActive */
export function useShortcuts(editor, isActive) {
  /** @type {Record<string, () => unknown>} */
  const plain = {
    delete: editor.clearSelection,
    escape: () => (editor.selection = null),
    ...Object.fromEntries(TOOLS.map(([tool, , key]) => [key.toLowerCase(), () => editor.chooseTool(tool)])),
  };

  const isReady = () => isActive() && editor.tileset && !document.querySelector('dialog[open]');
  /** @param {Event} event */
  const isTyping = (event) => /** @type {Element} */ (event.target).matches?.('input, textarea, select');

  /** @param {KeyboardEvent} event */
  function onKey(event) {
    if (!isReady()) return;
    if (event.key === 'Alt') event.preventDefault(); // else the browser opens its menu after picking a colour
    if (isTyping(event) || event.altKey || event.ctrlKey || event.metaKey || editor.drawing) return;
    plain[event.key.toLowerCase()]?.();
  }

  /** Also for cutting. @param {ClipboardEvent} event */
  function onCopy(event) {
    if (!isReady() || isTyping(event) || editor.drawing || !editor.copySelection()) return;
    // Replaces an image copied earlier, so that pasting always gives what was copied last
    event.clipboardData?.setData('text/plain', 'Tile');
    event.preventDefault();
    if (event.type === 'cut') editor.clearSelection();
  }

  /** @param {ClipboardEvent} event */
  async function onPaste(event) {
    if (!isReady() || isTyping(event) || editor.drawing) return;
    event.preventDefault();
    const file = [...(event.clipboardData?.files ?? [])].find(({ type }) => type.startsWith('image/'));
    if (!file) return editor.pasteClipboard();
    const picture = await readPixels(file).catch(() => null); // not an image the browser can read
    if (!picture || !isReady() || editor.drawing) return;
    editor.pastePiece({ width: picture.width, height: picture.height, pixels: toSlots(picture.data, editor.palette) });
  }

  /** @type {[string, (event: any) => unknown][]} */
  const listeners = [['keydown', onKey], ['copy', onCopy], ['cut', onCopy], ['paste', onPaste]];
  onMounted(() => listeners.forEach(([type, listener]) => addEventListener(type, listener)));
  onBeforeUnmount(() => listeners.forEach(([type, listener]) => removeEventListener(type, listener)));
}

// Keyboard and clipboard of the tileset editor.
import { onBeforeUnmount, onMounted } from '../vendor/vue.esm-browser.prod.js';
import { toSlots } from '../domain/palette.js';
import { samePixels } from '../domain/paint.js';
import { readPixels, toCanvas, toPng } from './pictures.js';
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

  /** The image copied last, to recognise it when pasting. @type {ImageData|null} */
  let copied = null;

  /** Puts the copied selection into the system clipboard as an image, for other windows and programs. */
  function shareImage() {
    const { piece } = editor.clipboard;
    const canvas = toCanvas(piece, editor.palette);
    copied = canvas.getContext('2d').getImageData(0, 0, piece.width, piece.height);
    // Without permission the text stays there, and pasting works in this window only
    try {
      navigator.clipboard.write([new ClipboardItem({ 'image/png': toPng(canvas) })]).catch(() => {});
    } catch { /* the browser cannot write images */ }
  }

  /** Also for cutting. @param {ClipboardEvent} event */
  function onCopy(event) {
    if (!isReady() || isTyping(event) || editor.drawing || !editor.copySelection()) return;
    // Replaces an image copied earlier at once; the new image follows a moment later
    event.clipboardData?.setData('text/plain', 'Tile');
    event.preventDefault();
    shareImage();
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
    const pixels = toSlots(picture.data, editor.palette);
    // The own image keeps its place and its exact slots, also where two slots have the same colour
    const isOwn = copied?.width === picture.width && samePixels(pixels, toSlots(copied.data, editor.palette));
    if (isOwn) editor.pasteClipboard();
    else editor.pastePiece({ width: picture.width, height: picture.height, pixels });
  }

  /** @type {[string, (event: any) => unknown][]} */
  const listeners = [['keydown', onKey], ['copy', onCopy], ['cut', onCopy], ['paste', onPaste]];
  onMounted(() => listeners.forEach(([type, listener]) => addEventListener(type, listener)));
  onBeforeUnmount(() => listeners.forEach(([type, listener]) => removeEventListener(type, listener)));
}

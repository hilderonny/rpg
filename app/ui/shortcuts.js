// Keyboard of the tileset editor.
import { onBeforeUnmount, onMounted } from '../vendor/vue.esm-browser.prod.js';
import { TOOLS } from './tool-bar.js';

/** @param {import('./editor.js').Editor} editor @param {() => boolean} isActive */
export function useShortcuts(editor, isActive) {
  /** @type {Record<string, () => unknown>} */
  const withControl = {
    z: editor.undo,
    y: editor.redo,
    c: editor.copySelection,
    x: () => editor.copySelection() && editor.clearSelection(),
    v: editor.pasteClipboard,
  };
  /** @type {Record<string, () => unknown>} */
  const plain = {
    delete: editor.clearSelection,
    escape: () => (editor.selection = null),
    ...Object.fromEntries(TOOLS.map(([tool, , key]) => [key.toLowerCase(), () => editor.chooseTool(tool)])),
  };

  /** @param {KeyboardEvent} event */
  function onKey(event) {
    if (!isActive() || !editor.tileset || document.querySelector('dialog[open]')) return;
    if (event.key === 'Alt') event.preventDefault(); // else the browser opens its menu after picking a colour
    if (/** @type {Element} */ (event.target).matches?.('input, textarea, select') || event.altKey) return;
    const key = event.key.toLowerCase();
    const control = event.ctrlKey || event.metaKey;
    const action = control ? (key === 'z' && event.shiftKey ? editor.redo : withControl[key]) : plain[key];
    if (!action) return;
    if (control && key !== 'c') event.preventDefault();
    if (!editor.drawing) action();
  }
  onMounted(() => addEventListener('keydown', onKey));
  onBeforeUnmount(() => removeEventListener('keydown', onKey));
}

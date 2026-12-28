// Sorting a list by dragging its entries.
import { shallowRef } from '../vendor/vue.esm-browser.prod.js';

/**
 * @param {(id: string, gap: number) => void} onSort gap: 0 = before the first entry shown, 1 = behind it, …
 * @param {'x'|'y'} axis direction of the list
 */
export function useSorting(onSort, axis) {
  /** Id of the dragged entry and the gap it would go to. @type {import('vue').ShallowRef<{ id: string, gap?: number }|null>} */
  const drag = shallowRef(null);
  return {
    drag,
    /** @param {DragEvent} event @param {string} id */
    onStart(event, id) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', ''); // Firefox needs data
      drag.value = { id };
    },
    /** @param {DragEvent} event @param {number} index of the entry below the pointer */
    onOver(event, index) {
      if (!drag.value) return;
      event.preventDefault();
      const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
      const isBehind = axis === 'x' ? event.clientX > left + width / 2 : event.clientY > top + height / 2;
      drag.value = { ...drag.value, gap: index + (isBehind ? 1 : 0) };
    },
    /** @param {DragEvent} event */
    onDrop(event) {
      event.preventDefault();
      const { id, gap } = drag.value ?? {};
      drag.value = null;
      if (id !== undefined && gap !== undefined) onSort(id, gap);
    },
    /** Classes that show the gap at an entry. @param {number} index @param {number} count */
    gapAt: (index, count) => ({
      before: drag.value?.gap === index,
      behind: drag.value?.gap === index + 1 && index + 1 === count,
    }),
  };
}

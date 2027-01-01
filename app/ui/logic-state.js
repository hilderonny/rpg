// The logic of one object or character while it is edited: slots, dragging, keys. Shared by the editors of objects, characters and worlds, which each
// provide their own. Mechanisms: docs/architecture/objects.md
import { computed, inject, nextTick, onScopeDispose, reactive, ref, shallowRef } from '../vendor/vue.esm-browser.prod.js';
import { isActor } from '../domain/game.js';
import {
  MAX_BLOCKS, addAnswer, addRule, allBlocks, allOf, blocksIn, cellOfGoal, changeBlock, chooseProperty, chooseTarget, countBlocks, createBlock, createRule, findBlock,
  insertBlock, moveBlock, moveRule, nextPlace, removeAnswer, removeBlock, removeRule, setTrigger, templateOf, writeAnswer,
} from '../domain/logic.js';
import { countTemplateUses, templateOfTarget } from '../domain/template.js';
import { signOfCell, signOfTemplate } from './base.js';
import { newId } from './store.js';

/** @typedef {import('../domain/game.js').Block} Block */
/** @typedef {import('../domain/game.js').Game} Game */
/** @typedef {import('../domain/game.js').Rule} Rule */
/** @typedef {import('../domain/logic.js').Place} Place */
/** What is dragged: a block or a rule, new from the supply or already there. @typedef {{ block?: Block, rule?: Rule, isNew: boolean }} Item */
/** @typedef {ReturnType<typeof createLogic>} Logic */

export const LOGIC = Symbol('logic');
/** @returns {Logic} */
export const useLogic = () => /** @type {Logic} */ (inject(LOGIC));

/** Pixels until a press becomes dragging. */
const DRAG_START = 4;
/** Height of the zone at the edges that scrolls while dragging, and pixels per frame. */
const SCROLL_ZONE = 44;
const SCROLL_SPEED = 9;
const SIGN = 24;

/**
 * @param {object} options
 * @param {import('vue').ComputedRef<Game>} options.game
 * @param {import('vue').ComputedRef<{ template: import('../domain/game.js').Template, world: import('../domain/game.js').World|null, rules: Rule[] }|null>} options.owner
 *   world: null for a template; null: no object is chosen
 * @param {(edit: (rules: Rule[]) => Rule[]) => void} options.edit changes the rules of the owner
 * @param {() => string} options.openWorldId of the world editor, where the choice of a goal begins
 * @param {(blockId: string) => void} [options.aim] lets the user click a target; without it the slot is a menu
 */
export function createLogic({ game, owner, edit, openWorldId, aim }) {
  const rules = computed(() => owner.value?.rules ?? []);
  const isFull = computed(() => countBlocks(rules.value) >= MAX_BLOCKS);
  /** Element that holds the rules. @type {import('vue').Ref<HTMLElement|null>} */
  const root = ref(null);

  // What slots show

  /** @param {string|null} target */
  const meantBy = (target) => owner.value && templateOfTarget(game.value, owner.value, target);
  /** @param {import('../domain/game.js').Cell|null|undefined} cell */
  const signOf = (cell) => signOfCell(cell, game.value.tilesets, SIGN);
  /** Of a template. @param {import('../domain/game.js').Template|null|undefined} template */
  const signFor = (template) => signOfTemplate(template, game.value.tilesets, SIGN);
  const items = computed(() => game.value?.items ?? []);
  const sounds = computed(() => game.value?.sounds ?? []);
  const songs = computed(() => game.value?.songs ?? []);
  /** @param {string|null} id of an item */
  const signOfItem = (id) => signOf(items.value.find((item) => item.id === id)?.picture);
  /** What the owner is called in its own logic. */
  const selfName = computed(() => (owner.value && isActor(owner.value.template) ? 'Diese Figur' : 'Dieses'));
  /** @param {string|null} target @returns {{ name: string, sign: object|null }|null} null: nothing chosen */
  function describe(target) {
    if (target === 'player') {
      const player = game.value.actors.find(({ id }) => id === game.value.playerId);
      return { name: 'Spielfigur', sign: signFor(player) };
    }
    const template = meantBy(target);
    if (!template) return null;
    const placed = owner.value?.world?.placed.find(({ id }) => id === target);
    return { name: templateOf(target) === null ? (placed?.name ?? selfName.value) : `Alle ${template.name}`, sign: signFor(template) };
  }

  /** @param {import('../domain/game.js').GotoBlock} goal @returns {string} empty: none is chosen */
  function describeGoal(goal) {
    const world = game.value.worlds.find(({ id }) => id === goal.worldId);
    if (!world) return '';
    const { x, y } = cellOfGoal(world, goal);
    return `${world.name}, Feld ${x + 1} / ${y + 1}`;
  }

  /** Targets that mean everything placed of a template, for a menu; the player only if it was placed before it became the player. */
  const groups = computed(() => {
    if (!game.value) return [];
    const { things, actors, playerId } = game.value;
    const placeable = actors.filter(({ id }) => id !== playerId || countTemplateUses(game.value, id).placed > 0);
    return [...things, ...placeable].map(({ id, name }) => [allOf(id), `Alle ${name}`]);
  });

  // Changes

  /** @param {string} id @param {object} fields */
  const change = (id, fields) => edit((now) => changeBlock(now, id, fields));
  /** @param {Block} block @param {string} target */
  const setTarget = (block, target) => change(block.id, chooseTarget(block, target, meantBy(target)));
  /** @param {Block & { target: string|null }} block @param {string} property */
  function setProperty(block, property) {
    const template = meantBy(block.target);
    if (template || block.target === 'player') change(block.id, chooseProperty(block, template, property));
  }

  /** Focus by position, because the first edit gives every block of a placed object a new id. @param {string} id of a block or rule */
  function focus(id) {
    const ids = idsOf(rules.value);
    const at = ids.indexOf(id);
    nextTick(() => {
      const element = root.value?.querySelector(`[data-id="${idsOf(rules.value)[at]}"]`);
      if (!(element instanceof HTMLElement)) return;
      element.focus({ preventScroll: true });
      element.scrollIntoView({ block: 'nearest' });
    });
  }

  /** A block from the supply without dragging: at the end of the last rule. @param {Item} item */
  function append({ block, rule }) {
    if (!owner.value) return;
    if (rule) edit((now) => addRule(now, rule));
    else if (block) putBlock(block, null);
    // The new one is the last rule or the last block on the first level of it
    const last = rules.value.at(-1);
    const id = rule ? last?.id : last?.blocks.at(-1)?.id;
    if (id) focus(id);
  }

  /** @param {Block} block @param {Place|null} place null: at the end of the last rule; without a rule it brings one along */
  function putBlock(block, place) {
    edit((now) => {
      const last = now.at(-1);
      if (!last) return addRule(now, { ...createRule(newId()), blocks: [block] });
      return insertBlock(now, place ?? { ruleId: last.id, parentId: null, branch: null, index: last.blocks.length }, block);
    });
  }

  /** @param {string} id of a block or rule */
  const remove = (id) => edit((now) => removeRule(removeBlock(now, id), id));

  /** Delete, and Alt with the arrows. Only for the focused block itself, not for its slots. @param {KeyboardEvent} event @param {string} id */
  function onKey(event, id) {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'Delete') {
      event.preventDefault();
      event.stopPropagation();
      remove(id);
      return;
    }
    const way = event.altKey ? { ArrowUp: /** @type {const} */ (-1), ArrowDown: /** @type {const} */ (1) }[event.key] : undefined;
    if (!way) return;
    event.preventDefault();
    event.stopPropagation();
    const ids = idsOf(rules.value);
    const at = rules.value.findIndex((rule) => rule.id === id);
    const place = nextPlace(rules.value, id, way);
    const move = (/** @type {Rule[]} */ now) =>
      at >= 0 ? moveRule(now, id, way > 0 ? at + 2 : at - 1) : place ? moveBlock(now, id, place) : now;
    const next = idsOf(move(rules.value)).indexOf(id);
    edit(move);
    if (next >= 0 && ids.length) focus(idsOf(rules.value)[next]);
  }

  // Dragging with pointer events, so that it works with touch too

  /**
   * x, y: upper left corner of the held block. place, gap: where it would go. isOut: above the supply.
   * @type {import('vue').ShallowRef<(Item & { x: number, y: number, width: number, place: Place|null, gap: number|null, isOut: boolean })|null>}
   */
  const drag = shallowRef(null);
  /** @type {{ item: Item, id: number, startX: number, startY: number, x: number, y: number, dx: number, dy: number, width: number }|null} */
  let press = null;
  /** The click that follows a drag must not do anything. */
  let hasDragged = false;
  let frame = 0;

  /**
   * Finishes a number that is being typed. That edit can give the pressed block a new id (see focus), so it is looked up again.
   * @param {Item} item
   * @returns {Item}
   */
  function afterTyping(item) {
    const active = document.activeElement;
    if (!(active instanceof HTMLElement) || !active.matches('input, textarea')) return item;
    const at = idsOf(rules.value).indexOf((item.block ?? item.rule)?.id ?? '');
    active.blur();
    if (item.isNew || at < 0) return item;
    const id = idsOf(rules.value)[at];
    const rule = rules.value.find((entry) => entry.id === id);
    return { rule, block: findBlock(rules.value, id)?.block, isNew: false };
  }

  /** @param {PointerEvent} event @param {() => Item} item is made when it is needed */
  function onPress(event, item) {
    if (event.button !== 0 || !event.isPrimary || press || !owner.value) return;
    if (/** @type {Element} */ (event.target).closest('input, select, textarea')) return;
    event.stopPropagation(); // else the block around it would be taken too
    hasDragged = false;
    const { left, top, width } = /** @type {Element} */ (event.currentTarget).getBoundingClientRect();
    const { clientX: x, clientY: y } = event;
    press = { item: afterTyping(item()), id: event.pointerId, startX: x, startY: y, x, y, dx: x - left, dy: y - top, width };
    addEventListener('pointermove', onMove);
    addEventListener('pointerup', onUp);
    addEventListener('pointercancel', onCancel);
    addEventListener('blur', cancel);
    addEventListener('keydown', onEscape, true);
  }
  function cancel() {
    press = null;
    drag.value = null;
    cancelAnimationFrame(frame);
    removeEventListener('pointermove', onMove);
    removeEventListener('pointerup', onUp);
    removeEventListener('pointercancel', onCancel);
    removeEventListener('blur', cancel);
    removeEventListener('keydown', onEscape, true);
  }
  /** @param {PointerEvent} event */
  function onMove(event) {
    if (!press || event.pointerId !== press.id) return;
    if (event.pointerType === 'mouse' && event.buttons === 0) return cancel(); // released where nobody saw it
    [press.x, press.y] = [event.clientX, event.clientY];
    if (!drag.value) {
      if (Math.hypot(press.x - press.startX, press.y - press.startY) < DRAG_START) return;
      hasDragged = true;
      frame = requestAnimationFrame(scroll);
    }
    follow();
  }
  function follow() {
    if (!press) return;
    const { item, x, y, dx, dy, width } = press;
    const below = document.elementFromPoint(x, y);
    const isOut = Boolean(below?.closest('[data-supply]'));
    const isOver = !isOut && Boolean(root.value && below && root.value.contains(below));
    drag.value = {
      ...item, x: x - dx, y: y - dy, width, isOut,
      place: isOver && item.block ? placeFor(item) : null,
      gap: isOver && root.value && (item.rule || !rules.value.length) ? gapAt(root.value, y) : null,
    };
  }
  /** @param {Item} item @returns {Place|null} null also if the block must not go there */
  function placeFor({ block, isNew }) {
    if (!press || !root.value || !block) return null;
    const place = placeAt(root.value, press.x, press.y, block.id);
    if (!place) return null;
    if (isNew) return insertBlock(rules.value, place, block) === rules.value ? null : place;
    // Back to where it was is a place too
    const from = findBlock(rules.value, block.id)?.place;
    const isHome = from && from.ruleId === place.ruleId && from.parentId === place.parentId && from.branch === place.branch
      && (place.index === from.index || place.index === from.index + 1);
    return isHome || moveBlock(rules.value, block.id, place) !== rules.value ? place : null;
  }
  function scroll() {
    frame = requestAnimationFrame(scroll);
    const panel = root.value?.closest('.scrolls');
    if (!press || !panel) return;
    const { left, right, top, bottom } = panel.getBoundingClientRect();
    if (press.x < left || press.x > right || press.y < top || press.y > bottom) return;
    const by = press.y < top + SCROLL_ZONE ? -SCROLL_SPEED : press.y > bottom - SCROLL_ZONE ? SCROLL_SPEED : 0;
    const old = panel.scrollTop;
    panel.scrollTop += by;
    if (panel.scrollTop !== old) follow();
  }
  /** @param {PointerEvent} event */
  function onUp(event) {
    if (event.pointerId !== press?.id) return;
    const dropped = drag.value;
    cancel();
    if (!dropped) return;
    const { block, rule, isNew, place, gap, isOut } = dropped;
    if (isOut) {
      if (!isNew) remove(/** @type {{ id: string }} */ (block ?? rule).id);
    } else if (rule && gap !== null) edit((now) => (isNew ? addRule(now, rule, gap) : moveRule(now, rule.id, gap)));
    else if (block && isNew && (place || gap !== null)) putBlock(block, place);
    else if (block && place) edit((now) => moveBlock(now, block.id, place));
  }
  /** @param {PointerEvent} event */
  const onCancel = (event) => event.pointerId === press?.id && cancel();
  /** @param {KeyboardEvent} event */
  function onEscape(event) {
    if (event.key !== 'Escape' || !drag.value) return;
    event.preventDefault();
    event.stopPropagation();
    cancel();
  }
  onScopeDispose(cancel);

  // Dialogs

  /** Block whose picture is being chosen. */
  const pickingId = ref('');
  /** Answer to be deleted, if blocks get lost with it. @type {import('vue').ShallowRef<{ blockId: string, answerId: string }|null>} */
  const losing = shallowRef(null);
  /** @param {string} blockId @param {string} answerId */
  function askRemoval(blockId, answerId) {
    const block = blockOf(blockId);
    if (block && blocksIn(block, answerId).length) losing.value = { blockId, answerId };
    else edit((now) => removeAnswer(now, blockId, answerId));
  }
  /** Block whose goal is being chosen. */
  const goalId = ref('');
  const blockOf = (/** @type {string} */ id) => (id ? findBlock(rules.value, id)?.block : undefined);

  return reactive({
    owner, rules, isFull, root, drag, meantBy, selfName, signOf, items, signOfItem, sounds, songs, describe, groups, aim, focus,
    palette: computed(() => game.value.palette),
    tilesets: computed(() => game.value.tilesets),
    change, setTarget, setProperty, append, remove, onKey, onPress, cancel,
    setTrigger: (id, trigger) => edit((now) => setTrigger(now, id, trigger)),
    /** @param {MouseEvent} event a click; one from the keyboard never ends a drag */
    wasDragged: (event) => hasDragged && event.detail > 0,
    /** It shows an empty target, whose place in the world is being clicked. */
    aimedId: ref(''),
    picking: computed(() => blockOf(pickingId.value)),
    pick: (id) => (pickingId.value = id),
    describeGoal, openWorldId,
    addAnswer: (blockId) => edit((now) => addAnswer(now, blockId, newId())),
    writeAnswer: (blockId, answerId, text) => edit((now) => writeAnswer(now, blockId, answerId, text)),
    removeAnswer: askRemoval, losing,
    /** @param {boolean} isSure */
    closeLosing(isSure) {
      const lost = losing.value;
      losing.value = null;
      if (isSure && lost) edit((now) => removeAnswer(now, lost.blockId, lost.answerId));
    },
    game: computed(() => game.value),
    choosingGoal: computed(() => blockOf(goalId.value)),
    /** @param {string} id empty: closes the dialog */
    chooseGoal: (id) => (goalId.value = id),
  });
}

/** Ids of rules and blocks from top to bottom. @param {Rule[]} rules */
const idsOf = (rules) => rules.flatMap((rule) => [rule.id, ...[...allBlocks([rule])].map(({ block }) => block.id)]);

/** In the logic of a character "Bewege" means the character itself, else the player (decision 0060). @param {Block['kind']|'when'} kind @param {Logic} logic @returns {Item} */
export function newItem(kind, { owner }) {
  if (kind === 'when') return { rule: createRule(newId()), isNew: true };
  const block = createBlock(kind, newId());
  return { block: block.kind === 'move' && owner && isActor(owner.template) ? { ...block, target: 'self' } : block, isNew: true };
}

/** Vertical distance to an element, 0 inside. @param {Element} element @param {number} y */
function distanceTo(element, y) {
  const { top, bottom } = element.getBoundingClientRect();
  return Math.max(0, top - y, y - bottom);
}
/** @param {Element[]} elements @param {number} y */
const nearest = (elements, y) => elements.reduce((best, entry) => (distanceTo(entry, y) < distanceTo(best, y) ? entry : best));
/** Number of elements whose middle is above. @param {Element[]} elements @param {number} y */
const countAbove = (elements, y) =>
  elements.filter((element) => {
    const { top, bottom } = element.getBoundingClientRect();
    return (top + bottom) / 2 < y;
  }).length;

/** @param {HTMLElement} root @param {number} y */
const gapAt = (root, y) => countAbove([...root.querySelectorAll('.is-when')], y);

/**
 * The gap between blocks that a pointer means: in the innermost list at its height, else in the nearest one.
 * @param {HTMLElement} root
 * @param {number} x
 * @param {number} y
 * @param {string} heldId its own lists do not count
 * @returns {Place|null}
 */
function placeAt(root, x, y, heldId) {
  const lists = /** @type {HTMLElement[]} */ ([...root.querySelectorAll('[data-list]')]).filter((list) => !list.closest(`[data-id="${heldId}"]`));
  if (!lists.length) return null;
  const inside = lists.filter((list) => distanceTo(list, y) === 0 && x >= list.getBoundingClientRect().left);
  let list = inside.at(-1) ?? nearest(lists, y);
  // Between the branches of a block, for example on "sonst"
  for (const block of childBlocks(list)) {
    const inner = lists.filter((entry) => entry.dataset.parent === block.dataset.id);
    if (inner.length && y > inner[0].getBoundingClientRect().top && y < /** @type {HTMLElement} */ (inner.at(-1)).getBoundingClientRect().bottom) {
      list = nearest(inner, y);
    }
  }
  const { rule = '', parent, branch } = list.dataset;
  return {
    ruleId: rule, parentId: parent || null, branch: branch || null,
    index: countAbove(childBlocks(list), y),
  };
}
/** @param {Element} list @returns {HTMLElement[]} */
const childBlocks = (list) => /** @type {HTMLElement[]} */ ([...list.children].filter((child) => child instanceof HTMLElement && child.dataset.id));

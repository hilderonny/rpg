// State of the character editor and everything that changes it. Mechanisms: docs/architecture/actor-editor.md
import { computed, inject, reactive, ref } from '../vendor/vue.esm-browser.prod.js';
import {
  addActor, addLook, countLookUses, countLostLooks, countPlayerBlocks, createActor, createLook, duplicateLook, editActor, editLook, lookFor, lookOf, removeActor, removeLook, setLook, setPlayer,
} from '../domain/actor.js';
import { countTemplateUses, duplicateTemplate, editRules, renameTemplate } from '../domain/template.js';
import { createLogic } from './logic-state.js';
import { propertyActions } from './property-list.js';
import { newId } from './store.js';

/** @typedef {import('../domain/game.js').Cell} Cell */
/** @typedef {import('../domain/game.js').Direction} Direction */
/** @typedef {import('../domain/game.js').Game} Game */
/** @typedef {import('../domain/game.js').Tileset} Tileset */
/**
 * What a direction shows, with what is needed for it. count: tiles that are really there.
 * @typedef {{ look: Cell, tileset: Tileset, index: number, count: number }} Shown
 */
/** @typedef {ReturnType<typeof createActorEditor>} ActorEditorState */

export const ACTOR_EDITOR = Symbol('character editor');
/** @returns {ActorEditorState} */
export const useActorEditor = () => /** @type {ActorEditorState} */ (inject(ACTOR_EDITOR));

/** @type {Record<Direction, string>} */
export const DIRECTION_NAMES = { up: 'Nach oben', left: 'Nach links', right: 'Nach rechts', down: 'Nach unten' };

/** @param {import('./workspace.js').Workspace} workspace */
export function createActorEditor(workspace) {
  const { change } = workspace;
  const game = computed(() => /** @type {Game} */ (workspace.game));
  const actors = computed(() => game.value?.actors ?? []);
  const tilesets = computed(() => (game.value?.tilesets ?? []).filter(({ usage }) => usage === 'character'));
  const palette = computed(() => game.value.palette);
  const player = computed(() => actors.value.find((entry) => entry.id === game.value.playerId));

  /** @type {import('vue').Ref<'looks'|'logic'>} */
  const mode = ref('looks');

  // Choice; what is not there (any more) falls back to the first entry

  const actorId = ref('');
  const actor = computed(() => actors.value.find((entry) => entry.id === actorId.value) ?? actors.value[0]);
  const lookId = ref('');
  const look = computed(() => actor.value?.looks.find(({ id }) => id === lookId.value) ?? actor.value?.looks[0]);
  /** @type {import('vue').Ref<Direction>} */
  const direction = ref('down');
  /** Tileset opened by hand; empty: that of the direction. */
  const tilesetId = ref('');
  const tileset = computed(() => {
    const find = (/** @type {string|undefined} */ id) => tilesets.value.find((entry) => entry.id === id);
    return find(tilesetId.value) ?? find(actor.value && lookOf(actor.value, look.value?.id, direction.value)?.tilesetId) ?? tilesets.value[0];
  });

  /** @param {string} id */
  function chooseActor(id) {
    if (id !== actor.value?.id) tilesetId.value = lookId.value = '';
    actorId.value = id;
  }
  /** @param {string} id */
  function chooseLook(id) {
    if (id !== look.value?.id) tilesetId.value = '';
    lookId.value = id;
  }
  /** @param {Direction} next */
  function chooseDirection(next) {
    if (next !== direction.value) tilesetId.value = '';
    direction.value = next;
  }

  /** @param {Cell|null|undefined} cell @returns {Shown|null} */
  function show(cell) {
    const set = cell && tilesets.value.find((entry) => entry.id === cell.tilesetId);
    if (!set) return null;
    const index = set.tiles.findIndex((tile) => tile.id === cell.tileId);
    return { look: cell, tileset: set, index, count: Math.min(cell.count, set.tiles.length - index) };
  }
  /** What the chosen direction shows itself, null if it is empty. */
  const shown = computed(() => show(look.value?.directions[direction.value]));

  /** Milliseconds that the previewed character has been walking. */
  const time = ref(0);

  // Looks

  /** @param {Cell|null} cell */
  function putLook(cell) {
    const [id, inLook, at] = [actor.value.id, /** @type {import('../domain/game.js').Look} */ (look.value).id, direction.value];
    change((now) => setLook(now, id, inLook, at, cell));
  }
  /** @param {string} name */
  function newLook(name) {
    const { id } = actor.value;
    const created = createLook(name, newId);
    change((now) => addLook(now, id, created));
    chooseLook(created.id);
    chooseDirection('down');
  }
  /** @param {string} id */
  function copyLook(id) {
    const [actorIdNow, copyId] = [actor.value.id, newId()];
    change((now) => duplicateLook(now, actorIdNow, id, copyId));
    chooseLook(copyId);
  }
  /** @param {string} tileId */
  function chooseTile(tileId) {
    const { id, tiles } = /** @type {Tileset} */ (tileset.value);
    const following = tiles.length - tiles.findIndex((tile) => tile.id === tileId);
    putLook(lookFor(/** @type {import('../domain/game.js').Look} */ (look.value), direction.value, id, tileId, following));
  }
  /** @param {{ count?: number, duration?: number }} fields */
  function animate(fields) {
    if (shown.value) putLook({ ...shown.value.look, count: shown.value.count, ...fields });
  }

  // Characters

  /** @param {string} name */
  function newActor(name) {
    const created = createActor(name, newId);
    change((now) => addActor(now, created));
    chooseActor(created.id);
    chooseDirection('down');
  }
  /** @param {string} id */
  function copyActor(id) {
    const copyId = newId();
    change((now) => duplicateTemplate(now, id, copyId));
    chooseActor(copyId);
  }

  // Logic. The player character has none: the user steers it (decision 0069)

  const isPlayer = computed(() => Boolean(actor.value) && actor.value.id === player.value?.id);
  /** One that was placed before it became the player still walks around with its logic. */
  const hasLogic = computed(() => Boolean(actor.value) && (!isPlayer.value || countTemplateUses(game.value, actor.value.id).placed > 0));
  const logic = createLogic({
    game,
    owner: computed(() => (actor.value && hasLogic.value ? { template: actor.value, world: null, rules: actor.value.rules } : null)),
    edit(edit) {
      const { id } = actor.value;
      change((now) => editRules(now, id, edit));
    },
    openWorldId: () => workspace.worldId,
  });

  return reactive({
    game, mode, logic, isPlayer, hasLogic, actors, tilesets, palette, player, actor, look, direction, tileset, shown, time,
    show, chooseActor, chooseLook, chooseDirection, newLook, copyLook,
    /** The character is named, because a dialog can stay open while another one is chosen. @param {string} id @param {string} inLook @param {Parameters<typeof editLook>[3]} fields */
    editLook: (id, inLook, fields) => change((now) => editLook(now, id, inLook, fields)),
    usesOfLook: (id, inLook) => countLookUses(game.value, id, inLook),
    deleteLook: (id, inLook) => change((now) => removeLook(now, id, inLook)),
    chooseTileset: (id) => (tilesetId.value = id),
    chooseTile, animate, newActor, copyActor,
    clearLook: () => putLook(null),
    renameActor: (id, name) => change((now) => renameTemplate(now, id, name)),
    /** @param {Parameters<typeof editActor>[2]} fields */
    edit(fields) {
      const { id } = actor.value;
      change((now) => editActor(now, id, fields));
    },
    properties: propertyActions(workspace),
    lostLooks: (id) => countLostLooks(game.value, id),
    /** player: blocks that mean the player character, items: those that grant it something; both if nobody is left to play. looks: blocks that lose the look because the next one plays. */
    usesOfActor(id) {
      const isLast = actors.value.length === 1;
      return {
        ...countTemplateUses(game.value, id),
        player: isLast ? countPlayerBlocks(game.value) : 0,
        looks: id === player.value?.id && !isLast ? countLostLooks(game.value, actors.value.find((entry) => entry.id !== id).id) : 0,
        items: isLast ? game.value.items.filter(({ grants }) => grants.length).length : 0,
      };
    },
    deleteActor: (id) => change((now) => removeActor(now, id)),
    setPlayer: (id) => change((now) => setPlayer(now, id)),
  });
}

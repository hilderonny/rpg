// For tests of the running game: small blocks, and a world drawn with letters.
import { createBlock } from '../../app/domain/logic.js';
import { advancePlay, beginPlay, interact, speechOf } from '../../app/domain/play.js';

export const picture = (tileId) => ({ tilesetId: 's', tileId, count: 1, duration: 250 });
export const set = (target, property, value, mode = 'to') => ({ ...createBlock('set', 'x'), target, property, value, mode });
export const when = (target, property, value, then, otherwise = [], compare = 'is') => ({ ...createBlock('if', 'x'), target, property, value, compare, then, else: otherwise });
export const say = (text) => ({ id: 'x', kind: 'say', text });
/** answers: text to blocks; the text is also the id. */
export const ask = (text, answers) => ({ id: 'x', kind: 'ask', text, answers: Object.entries(answers).map(([id, blocks]) => ({ id: id.trim() || 'empty', text: id, blocks })) });
export const move = (target, direction, count = 1, duration = 250 * count, manner = 'walk') => ({ id: 'x', kind: 'move', target, direction, count, duration, manner });
export const admit = { id: 'x', kind: 'admit' };
/** Looks by name, each with the time of a step. */
export const looksOf = (times) => Object.entries(times).map(([id, stepTime]) => ({ id, name: id, stepTime, movesStanding: false, directions: { up: null, right: null, down: null, left: null } }));
export const goto = (worldId, x, y, direction = 'down') => ({ ...createBlock('goto', 'x'), worldId, x, y, direction });
export const on = (kind, ...blocks) => ({ id: `${kind}-${Math.round(blocks.length)}`, trigger: { kind }, blocks });
export const onChange = (propertyId, ...blocks) => ({ id: `change-${propertyId}`, trigger: { kind: 'change', propertyId }, blocks });

/**
 * Rows of a map: '#' blocked, '@' player, other letters an object each, described in `things`:
 * { isWalkable, properties: { name: initial }, values, rules }, for characters { isActor: true, looks: { name: time of a step }, facing, isVisible, ... };
 * '@' describes the player character, which is not placed
 */
export function begin(rows, things = {}, more = [], seed = 0, items = []) {
  const width = rows[0].length;
  const letters = [...rows.join('')];
  const at = (index) => ({ x: index % width, y: Math.floor(index / width) });
  const templatesOf = (wanted) => Object.entries(things).filter(([, { isActor = false }]) => isActor === wanted).map(([id, fields]) => templateOf(id, fields));
  const templateOf = (id, { isActor, isWalkable = false, looks = { gehen: 250 }, facing = 'down', isVisible = true, properties = {}, rules = [] }) => ({
    id, name: id, rules, ...(isActor ? { looks: looksOf(looks), facing, isVisible } : { picture: picture(id), isWalkable }),
    properties: Object.entries(properties).map(([name, initial]) => ({ id: name, name, initial })),
  });
  const placed = letters.flatMap((letter, index) =>
    letter !== '@' && things[letter] ? [{ id: letter, thingId: letter, name: letter, ...at(index), values: things[letter].values ?? {}, rules: null }] : [],
  );
  placed.push(...more);
  const world = { id: 'w', width, height: rows.length, blocked: Uint8Array.from(letters, (letter) => (letter === '#' ? 1 : 0)), placed };
  const game = { worlds: [world], things: templatesOf(false), actors: templatesOf(true), playerId: things['@'] ? '@' : null, items, sounds: [], songs: [] };
  let play = beginPlay(game, { world, ...at(letters.indexOf('@')) }, seed);
  return {
    game, world,
    get play() { return play; },
    get at() { return [play.mover.x, play.mover.y]; },
    get text() { return play.text; },
    get speech() { return speechOf(play); },
    thing: (id) => play.worlds.w[id],
    /** Holds a direction, or nothing, for some seconds. */
    wait(seconds, wanted = null, frame = 1 / 60) {
      for (let count = Math.round(seconds / frame); count > 0; count--) play = advancePlay(game, play, wanted, frame);
      return this;
    },
    step(direction) { return this.wait(1 / 60, direction).wait(0.4); },
    press(answerId) { play = interact(game, play, answerId); return this; },
  };
}

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_BLOCKS, MAX_DEPTH, addRule, allBlocks, changeBlock, chooseProperty, chooseTarget, copyRules, countBlocks, createBlock, createRule, findBlock,
  insertBlock, limitNumber, moveBlock, moveRule, nextPlace, removeBlock, removeRule, setTrigger,
} from '../../app/domain/logic.js';

const say = (id) => ({ id, kind: 'say', text: id });
const place = (ruleId, index, parentId = null, branch = null) => ({ ruleId, parentId, branch, index });
/** r: a, if(b | c), d; s: empty */
const start = () => [
  { ...createRule('r'), blocks: [say('a'), { ...createBlock('if', 'i'), then: [say('b')], else: [say('c')] }, say('d')] },
  createRule('s'),
];
/** For example "r: a i(b|c) d; s:" */
const show = (rules) => {
  const text = (blocks) => blocks.map((block) => (block.kind === 'if' ? `${block.id}(${text(block.then)}|${text(block.else)})` : block.id)).join(' ');
  return rules.map((rule) => `${rule.id}: ${text(rule.blocks)}`.trim()).join('; ');
};

test('blocks go in on every level', () => {
  assert.equal(show(insertBlock(start(), place('r', 1), say('x'))), 'r: a x i(b|c) d; s:');
  assert.equal(show(insertBlock(start(), place('r', 1, 'i', 'else'), say('x'))), 'r: a i(b|c x) d; s:');
  assert.equal(show(insertBlock(start(), place('s', 0), say('x'))), 'r: a i(b|c) d; s: x');
  const rules = start();
  assert.equal(insertBlock(rules, place('r', 0, 'a', 'then'), say('x')), rules, 'a text has no branches');
  assert.equal(insertBlock(rules, place('other', 0), say('x')), rules);
});

test('blocks move within a list, between lists and rules', () => {
  assert.equal(show(moveBlock(start(), 'a', place('r', 3))), 'r: i(b|c) d a; s:');
  assert.equal(show(moveBlock(start(), 'd', place('r', 0))), 'r: d a i(b|c); s:');
  assert.equal(show(moveBlock(start(), 'a', place('r', 0, 'i', 'then'))), 'r: i(a b|c) d; s:');
  assert.equal(show(moveBlock(start(), 'c', place('s', 0))), 'r: a i(b|) d; s: c');
  assert.equal(show(moveBlock(start(), 'i', place('s', 0))), 'r: a d; s: i(b|c)');
});

test('a move that changes nothing or leads into itself returns the same rules', () => {
  const rules = start();
  assert.equal(moveBlock(rules, 'a', place('r', 0)), rules);
  assert.equal(moveBlock(rules, 'a', place('r', 1)), rules);
  assert.equal(moveBlock(rules, 'i', place('r', 0, 'i', 'then')), rules);
  const nested = insertBlock(rules, place('r', 0, 'i', 'then'), createBlock('if', 'j'));
  assert.equal(moveBlock(nested, 'i', place('r', 0, 'j', 'else')), nested);
  assert.equal(moveBlock(rules, 'a', place('other', 0)), rules);
});

test('removing and changing', () => {
  assert.equal(show(removeBlock(start(), 'c')), 'r: a i(b|) d; s:');
  assert.equal(show(removeBlock(start(), 'i')), 'r: a d; s:');
  const rules = start();
  assert.equal(removeBlock(rules, 'x'), rules);
  assert.equal(changeBlock(rules, 'c', { text: 'c' }), rules);
  assert.equal(findBlock(changeBlock(rules, 'c', { text: 'neu' }), 'c').block.text, 'neu');
});

test('rules can be added, sorted, removed and get a trigger', () => {
  const rules = addRule(start(), createRule('t'));
  assert.deepEqual(moveRule(rules, 't', 0).map(({ id }) => id), ['t', 'r', 's']);
  assert.deepEqual(moveRule(rules, 'r', 2).map(({ id }) => id), ['s', 'r', 't']);
  assert.equal(moveRule(rules, 'r', 1), rules);
  assert.equal(moveRule(rules, 't', 4), rules, 'already the last one');
  assert.equal(moveRule(rules, 'r', -1), rules);
  assert.deepEqual(removeRule(rules, 'r').map(({ id }) => id), ['s', 't']);
  assert.deepEqual(setTrigger(rules, 's', { kind: 'enter' })[1].trigger, { kind: 'enter' });
});

test('a copy has new ids everywhere', () => {
  let count = 0;
  const copy = copyRules(start(), () => `n${++count}`);
  assert.match(show(copy), /^n1: n2 n5\(n3\|n4\) n6; n7:$/);
});

test('limits: 8 levels, 200 blocks', () => {
  let rules = [createRule('r')];
  for (let depth = 0; depth < 9; depth++) {
    rules = insertBlock(rules, depth ? place('r', 0, `i${depth - 1}`, 'then') : place('r', 0), createBlock('if', `i${depth}`));
  }
  assert.equal([...allBlocks(rules)].length, 8);
  const pair = insertBlock([createRule('r')], place('r', 0), { ...createBlock('if', 'j'), then: [say('x')] });
  const both = [...rules, { ...pair[0], id: 's' }];
  assert.equal(moveBlock(both, 'j', place('r', 0, 'i6', 'then')), both, 'its inner blocks count too');
  let many = [createRule('r')];
  for (let at = 0; at < 300; at++) many = insertBlock(many, place('r', 0), say(`b${at}`));
  assert.equal(countBlocks(many), MAX_BLOCKS);
  assert.equal(addRule(many, createRule('t')), many);
});

test('choosing a property brings a fitting value, another target keeps what it has too', () => {
  const picture = { tilesetId: 's', tileId: 't', count: 1, duration: 250 };
  const door = { picture, properties: [{ id: 'p', name: 'offen', initial: false }, { id: 'n', name: 'Zahl', initial: 3 }] };
  const block = { ...createBlock('set', 'b'), mode: 'by' };
  assert.deepEqual(chooseProperty(block, door, 'picture'), { property: 'picture', value: picture, mode: 'to' });
  assert.deepEqual(chooseProperty(block, door, 'walkable'), { property: 'walkable', value: true, mode: 'to' });
  assert.deepEqual(chooseProperty(block, door, 'n'), { property: 'n', value: 0, mode: 'to' });
  const chosen = { ...block, property: 'n', value: 5 };
  assert.deepEqual(chooseTarget(chosen, 'x', door), { target: 'x' });
  assert.deepEqual(chooseTarget(chosen, 'x', { picture: null, properties: [] }), { target: 'x', property: null, value: null, mode: 'to' });
  assert.deepEqual(chooseTarget(createBlock('move', 'm'), 'player', null), { target: 'player' });
  assert.deepEqual([limitNumber(1e9), limitNumber(-1e9), limitNumber(1.4)], [999_999, -999_999, 1]);
});

test('with the keys a block visits every place, down and up again', () => {
  const visit = (rules, id, way) => {
    const seen = [];
    let now = rules;
    for (let place = nextPlace(now, id, way); place; place = nextPlace(now, id, way)) seen.push(show((now = moveBlock(now, id, place))));
    return { seen, now };
  };
  const down = visit(start(), 'a', 1);
  assert.deepEqual(down.seen, [
    'r: i(a b|c) d; s:', 'r: i(b a|c) d; s:', 'r: i(b|a c) d; s:', 'r: i(b|c a) d; s:', 'r: i(b|c) a d; s:', 'r: i(b|c) d a; s:', 'r: i(b|c) d; s: a',
  ]);
  const up = visit(down.now, 'a', -1);
  assert.deepEqual(up.seen, [...down.seen.slice(0, -1).reverse(), show(start())]);
});

test('by keys a block passes over a branch that is too deep for it', () => {
  let inner = [say('x'), { ...createBlock('if', 'deep') }];
  for (let level = 1; level < MAX_DEPTH; level++) inner = [{ ...createBlock('if', `i${level}`), then: inner }];
  const rules = [{ ...createRule('r'), blocks: inner }];
  const parent = /** @type {string} */ (findBlock(rules, 'x')?.place.parentId);
  assert.deepEqual(nextPlace(rules, 'x', 1), place('r', 2, parent, 'then'));
  assert.notEqual(moveBlock(rules, 'x', place('r', 2, parent, 'then')), rules);
});

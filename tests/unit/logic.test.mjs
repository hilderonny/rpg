import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_ANSWER, MAX_ANSWERS, MAX_BLOCKS, MAX_DEPTH, addAnswer, addRule, allBlocks, changeBlock, chooseProperty, chooseTarget, copyRules, countBlocks, createBlock, createRule, findBlock,
  insertBlock, isText, limitNumber, linesOf, moveBlock, moveRule, nextPlace, removeAnswer, removeBlock, removeRule, setTrigger, shownAnswers, withLine, writeAnswer,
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
  const inner = (block) => ({ if: () => [block.then, block.else], ask: () => block.answers.map(({ blocks }) => blocks) })[block.kind]?.();
  const text = (blocks) => blocks.map((block) => (inner(block) ? `${block.id}(${inner(block).map(text).join('|')})` : block.id)).join(' ');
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

/** r: a, q(b | | c), d */
const asking = () => {
  const answers = [['x', [say('b')]], ['y', []], ['z', [say('c')]]].map(([id, blocks]) => ({ id, text: id, blocks }));
  return [{ ...createRule('r'), blocks: [say('a'), { ...createBlock('ask', 'q'), answers }, say('d')] }];
};

test('blocks go into answers, out of them and never into their own', () => {
  assert.equal(show(insertBlock(asking(), place('r', 0, 'q', 'y'), say('n'))), 'r: a q(b|n|c) d');
  const rules = asking();
  assert.equal(insertBlock(rules, place('r', 0, 'q', 'then'), say('n')), rules, 'no such answer');
  assert.equal(show(moveBlock(asking(), 'c', place('r', 0, 'q', 'x'))), 'r: a q(c b||) d');
  assert.equal(show(moveBlock(asking(), 'b', place('r', 3))), 'r: a q(||c) d b');
  assert.equal(moveBlock(rules, 'q', place('r', 0, 'q', 'y')), rules);
  const nested = insertBlock(rules, place('r', 0, 'q', 'y'), createBlock('ask', 'p'));
  assert.equal(moveBlock(nested, 'q', place('r', 0, 'p', 'ja')), nested);
  assert.equal(show(removeBlock(nested, 'c')), 'r: a q(b|p(|)|) d');
  assert.equal(findBlock(changeBlock(rules, 'c', { text: 'neu' }), 'c').block.text, 'neu');
  let count = 0;
  assert.equal(show(copyRules(asking(), () => `n${++count}`)), 'n1: n2 n5(n3||n4) n6');
});

test('the keys lead through all answers', () => {
  const seen = [];
  let now = asking();
  for (let to = nextPlace(now, 'a', 1); to; to = nextPlace(now, 'a', 1)) seen.push(show((now = moveBlock(now, 'a', to))));
  assert.deepEqual(seen, ['r: q(a b||c) d', 'r: q(b a||c) d', 'r: q(b|a|c) d', 'r: q(b||a c) d', 'r: q(b||c a) d', 'r: q(b||c) a d', 'r: q(b||c) d a']);
  for (const back of [...seen.slice(0, -1).reverse(), show(asking())]) assert.equal(show((now = moveBlock(now, 'a', nextPlace(now, 'a', -1)))), back);
});

test('depth counts in answers too', () => {
  let rules = [createRule('r')];
  for (let depth = 0; depth < 9; depth++) rules = insertBlock(rules, depth ? place('r', 0, `q${depth - 1}`, 'nein') : place('r', 0), createBlock('ask', `q${depth}`));
  assert.equal([...allBlocks(rules)].length, MAX_DEPTH);
});

test('a question has one to four answers', () => {
  let rules = [{ ...createRule('r'), blocks: [createBlock('ask', 'q')] }];
  const texts = () => findBlock(rules, 'q').block.answers.map(({ text }) => text);
  for (let at = 0; at < 5; at++) rules = addAnswer(rules, 'q', `n${at}`);
  assert.deepEqual([texts().length, shownAnswers(findBlock(rules, 'q').block).length], [MAX_ANSWERS, 2]);
  rules = writeAnswer(rules, 'q', 'n0', 'x'.repeat(50));
  assert.deepEqual(texts(), ['Ja', 'Nein', 'x'.repeat(MAX_ANSWER), '']);
  assert.equal(writeAnswer(rules, 'q', 'ja', 'Ja'), rules);
  for (const id of ['n0', 'ja', 'n1', 'nein']) rules = removeAnswer(rules, 'q', id);
  assert.deepEqual(texts(), ['Nein'], 'the last one stays');
  assert.equal(addAnswer(asking(), 'a', 'n')[0].blocks[0].answers, undefined);
});

test('the player cannot turn to itself and is always visible', () => {
  const player = { looks: [{ id: 'l' }], properties: [{ id: 'p', name: 'hilft', initial: false }] };
  const turn = { ...createBlock('set', 'b'), property: 'facing', value: 'toPlayer' };
  assert.deepEqual(chooseTarget(turn, 'player', player), { target: 'player', value: 'down' });
  assert.deepEqual(chooseTarget({ ...turn, property: 'visible', value: true }, 'player', player), { target: 'player', property: null, value: null, mode: 'to' });
  assert.deepEqual(chooseTarget({ ...turn, property: 'p', value: true }, 'player', player), { target: 'player' });
});

test('another target keeps a look only if it has it too', () => {
  const walker = { looks: [{ id: 'a' }, { id: 'b' }], properties: [] };
  const block = { ...createBlock('set', 'b'), property: 'look', value: 'b' };
  assert.deepEqual([chooseTarget(block, 'x', walker), chooseTarget({ ...block, value: 'c' }, 'x', walker)], [{ target: 'x', value: 'b' }, { target: 'x', value: 'a' }]);
  assert.deepEqual(chooseTarget(block, 'x', { picture: null, properties: [] }), { target: 'x', property: null, value: null, mode: 'to' });
  assert.deepEqual(chooseProperty(block, walker, 'look'), { property: 'look', value: 'a', mode: 'to' });
});

test('a text has two lines, the second only if it is not empty', () => {
  assert.deepEqual(['', 'a', 'a\nb', '\nb'].map(linesOf), [['', ''], ['a', ''], ['a', 'b'], ['', 'b']]);
  assert.deepEqual([withLine('a', 1, 'b'), withLine('a\nb', 0, ''), withLine('a\nb', 1, ''), withLine('a', 0, 'x\ny')], ['a\nb', '\nb', 'a', 'x y']);
  assert.equal(withLine('', 0, '10\u00a0km'), '10\u00a0km');
  const long = 'x'.repeat(201);
  assert.equal(withLine('', 1, long).length, 201, 'the line break and 200 characters');
  assert.deepEqual([withLine('a', 1, long), '\n', 'a\nb\nc', long, 3].map(isText), [true, true, false, false, false]);
});

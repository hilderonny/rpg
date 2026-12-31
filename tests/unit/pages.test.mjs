import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pageAt, pagesOf } from '../../app/domain/pages.js';

/** Parts of at most so many characters. */
const split = (text, most) => pagesOf(text, (part) => part.length <= most);
const texts = (text, most) => split(text, most).map((page) => page.text);

test('a text that fits is one part, also exactly', () => {
  assert.deepEqual(split('ein Text', 20), [{ from: 0, text: 'ein Text' }]);
  assert.deepEqual(texts('ein Text', 8), ['ein Text']);
});

test('a longer text breaks at spaces', () => {
  assert.deepEqual(split('eins zwei drei', 9), [{ from: 0, text: 'eins zwei' }, { from: 10, text: 'drei' }]);
  assert.deepEqual(texts('eins zwei drei', 8), ['eins', 'zwei', 'drei']);
  assert.deepEqual(texts('10\u00a0Taler', 5), ['10\u00a0Ta', 'ler']);
});

test('a word that is too long alone breaks inside, never within a character', () => {
  assert.deepEqual(texts('o Donaudampfschiff ahoi', 7), ['o', 'Donauda', 'mpfschi', 'ff ahoi']);
  assert.deepEqual(texts('😀😀😀', 3), ['😀', '😀', '😀']);
  assert.deepEqual(texts('abc', 0), ['a', 'b', 'c'], 'it ends even if nothing fits');
});

test('spaces at breaks and ends are left out, those between stay', () => {
  assert.deepEqual(texts('  a  b   c \n', 4), ['a  b', 'c']);
  for (const text of ['', '     ']) assert.deepEqual(split(text, 4), [{ from: 0, text: '' }]);
});

test('a chosen line break counts, and lines that are too long go on in the next part', () => {
  /** Two lines of at most ten characters. */
  const inBox = (/** @type {string} */ part) => part.split('\n').reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / 10)), 0) <= 2;
  const parts = (/** @type {string} */ text) => pagesOf(text, inBox).map((page) => page.text);
  assert.deepEqual(parts('oben\nunten'), ['oben\nunten']);
  assert.deepEqual(parts('\nunten'), ['\nunten'], 'an empty first line stays');
  assert.deepEqual(parts('\neins zwei drei vier'), ['\neins zwei', 'drei vier'], 'also in parts');
  assert.deepEqual(parts('eins zwei drei\nvier'), ['eins zwei drei', 'vier']);
  assert.deepEqual(parts('eins\nzwei drei vier'), ['eins\nzwei drei', 'vier']);
});

test('the parts joined are the text', () => {
  const text = 'Früher stand meine Truhe gleich hier neben dem Haus. Eines Nachts war sie weg, Siebenmeilenstiefelverkäufer!';
  for (let most = 1; most < text.length + 2; most++) {
    const pages = split(text, most);
    assert.equal(pages.map((page) => page.text).join('').replaceAll(' ', ''), text.replaceAll(' ', ''));
    assert.ok(pages.every((page) => page.text.length <= most && text.startsWith(page.text, page.from)));
  }
});

test('the longest text is measured only a few times', () => {
  let count = 0;
  pagesOf('wort '.repeat(40), (part) => (count++, part.length <= 60));
  assert.ok(count < 40);
});

test('the part with a character', () => {
  const pages = split('eins zwei drei', 4);
  assert.deepEqual([0, 3, 4, 5, 10, 99].map((offset) => pageAt(pages, offset)), [0, 0, 0, 1, 2, 2]);
});

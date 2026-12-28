import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { APP, VERSION_LINE, appFiles, expectedPrecache } from '../../tools/precache.mjs';

const files = appFiles();
const read = (file) => readFileSync(join(APP, file), 'utf8');
const own = files.filter((file) => !file.startsWith('vendor/'));

test('domain/ and art/ import nothing outside themselves', () => {
  const problems = [];
  for (const file of own.filter((name) => /^(domain|art)\//.test(name))) {
    for (const [, target] of read(file).matchAll(/(?:\bfrom|\bimport)\s*\(?\s*['"]([^'"]+)['"]/g)) {
      const path = target.startsWith('.') ? posix.join(posix.dirname(file), target) : target;
      if (!/^(domain|art)\//.test(path)) problems.push(`${file}: ${target}`);
    }
  }
  assert.deepEqual(problems, []);
});

test('domain/ and art/ use no browser objects, no clock and no randomness', () => {
  const forbidden = /\b(document|window|navigator|localStorage|indexedDB)\s*[.?[]|\bDate\b|Math\.random|\bcrypto\b/;
  assert.deepEqual(own.filter((name) => /^(domain|art)\//.test(name) && forbidden.test(read(name))), []);
});

test('precache.json and the version in sw.js fit the files of the app (else: npm run precache)', () => {
  const expected = expectedPrecache();
  assert.deepEqual(JSON.parse(read('precache.json')), expected.files);
  assert.equal(read('sw.js').match(VERSION_LINE)?.[1], expected.version, 'run: npm run precache');
});

test('no absolute or external URL in the app (decision 0016)', () => {
  const problems = [];
  for (const file of own.filter((name) => /\.(js|css|html|json|webmanifest)$/.test(name))) {
    const found = read(file).match(/https?:\/\/|\b(?:src|href)="\/|["'(]\/\/|url\(["']?\/|(?:from|import|fetch\()\s*['"]\/|_url": "\/|"src": "\//);
    if (found) problems.push(`${file}: ${found[0]}`);
  }
  assert.deepEqual(problems, []);
});

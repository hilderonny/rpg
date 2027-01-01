import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { GROUPS } from '../../app/handbuch/seiten.js';
import { APP, appFiles, expectedPrecache } from '../../tools/precache.mjs';

const ROOT = 'handbuch/';
const files = appFiles().filter((file) => file.startsWith(ROOT)).map((file) => file.slice(ROOT.length));
const listed = GROUPS.flatMap((group) => group.pages);
const pages = files.filter((file) => file.endsWith('.html')).map((file) => ({ file, text: readFileSync(join(APP, ROOT, file), 'utf8') }));
/** @param {string} target relative to the pages */
const exists = (target) => appFiles().includes(posix.join(ROOT, target));
const attribute = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];

test('seiten.js lists exactly the pages that exist', () => {
  assert.deepEqual(listed.map(({ file }) => file).sort(), pages.map(({ file }) => file).sort());
});

test('title and heading of a page are those in the list', () => {
  for (const { file, text } of pages) {
    const title = listed.find((page) => page.file === file)?.title;
    assert.equal(text.match(/<title>(.*?)<\/title>/)?.[1], title, file);
    assert.deepEqual([...text.matchAll(/<h1>(.*?)<\/h1>/g)].map(([, heading]) => heading), [title], file);
  }
});

test('every picture exists, has an alt text and is used', () => {
  const images = pages.flatMap(({ file, text }) => [...text.matchAll(/<img\s[^>]*>/g)].map(([tag]) => ({ file, tag })));
  for (const { file, tag } of images) assert.ok(attribute(tag, 'alt'), `${file}: ${tag}`);
  const used = new Set(images.map(({ tag }) => attribute(tag, 'src')));
  assert.deepEqual([...used].sort(), files.filter((file) => file.startsWith('bilder/')).sort());
});

test('links lead to files of the manual or back to the app', () => {
  for (const { file, text } of pages) {
    const targets = [...text.matchAll(/<(?:a|link)\s[^>]*>/g)].map(([tag]) => attribute(tag, 'href')?.split('#')[0]);
    assert.ok(targets.includes('../'), `${file}: no way back to the app`);
    for (const target of targets) assert.ok(target === '../' || exists(target ?? ''), `${file}: ${target}`);
  }
});

test('the overview links to every page', () => {
  const overview = pages.find(({ file }) => file === 'index.html')?.text ?? '';
  for (const { file } of listed) if (file !== 'index.html') assert.ok(overview.includes(`href="${file}"`), file);
});

test('the offline copy leaves the manual out', () => {
  assert.deepEqual(expectedPrecache().files.filter((file) => file.startsWith(ROOT)), []);
});

test('the reference explains every block', () => {
  const kinds = readFileSync(join(APP, 'ui/logic-block.js'), 'utf8').match(/export const KINDS = \{([\s\S]*?)\n\};/)?.[1] ?? '';
  const labels = [...kinds.matchAll(/label: '([^']+)'/g)].map(([, label]) => label);
  assert.ok(labels.length >= 9);
  const reference = pages.find(({ file }) => file === 'logik.html')?.text ?? '';
  for (const label of labels) assert.ok(reference.includes(`<h2>${label}</h2>`), label);
});

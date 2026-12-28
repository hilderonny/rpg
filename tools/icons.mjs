// Draws the app icons from the campfire tile: node tools/icons.mjs
import { writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
import { fire } from '../app/art/world.js';
import { DEFAULT_PALETTE, EMPTY_SLOT, toRgba } from '../app/domain/palette.js';

const NIGHT = toRgba('#2b2054');
const GLOW = toRgba('#55387a');
const MEADOW = toRgba('#2d5230');

/** @param {number} size @param {number} dot pixels per dot of the tile */
function draw(size, dot) {
  const rows = [];
  const start = (size - 16 * dot) / 2;
  for (let y = 0; y < size; y++) {
    const row = Buffer.alloc(1 + size * 4);
    for (let x = 0; x < size; x++) {
      const column = Math.floor((x - start) / dot);
      const line = Math.floor((y - start) / dot);
      const slot = column >= 0 && line >= 0 && column < 16 && line < 16 ? fire[0].pixels[line * 16 + column] : EMPTY_SLOT;
      const ground = line >= 13 ? MEADOW : Math.hypot(column - 7.5, line - 7) < 8 ? GLOW : NIGHT;
      row.set(slot === EMPTY_SLOT ? ground : toRgba(DEFAULT_PALETTE[slot]), 1 + x * 4);
    }
    rows.push(row);
  }
  return png(size, Buffer.concat(rows));
}

function png(size, data) {
  const chunk = (type, body) => {
    const content = Buffer.concat([Buffer.from(type), body]);
    const length = Buffer.alloc(4);
    const sum = Buffer.alloc(4);
    length.writeUInt32BE(body.length);
    sum.writeUInt32BE(crc32(content));
    return Buffer.concat([length, content, sum]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 6], 8); // 8 bit, RGBA
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([signature, chunk('IHDR', head), chunk('IDAT', deflateSync(data)), chunk('IEND', Buffer.alloc(0))]);
}

const save = (name, size, dot) => writeFileSync(new URL(`../app/icons/${name}.png`, import.meta.url), draw(size, dot));
save('icon-192', 192, 10);
save('icon-512', 512, 28);
save('icon-maskable-512', 512, 20);

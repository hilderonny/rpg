// Touch buttons for the example game, 16 x 16 each (own work, 0BSD).
import { paint } from './picture.js';

/** From the fifth pixel on, in both directions. */
const SIGNS = {
  up: ['...##...', '..####..', '.######.', '########', '...##...', '...##...'],
  left: ['...#....', '..##....', '.#######', '.#######', '..##....', '...#....'],
  right: ['....#...', '....##..', '#######.', '#######.', '....##..', '....#...'],
  down: ['...##...', '...##...', '########', '.######.', '..####..', '...##...'],
  a: ['..####..', '.##..##.', '.##..##.', '.######.', '.##..##.', '.##..##.'],
  bag: ['..####..', '.#....#.', '########', '###..###', '########', '########'],
};

/** @typedef {{ line: string, face: string, light: string, dark: string, sign: string }} Colors */

/** A key with round corners, lit from the upper left. @param {string[]} sign @param {Colors} colors */
const key = (sign, colors) =>
  paint(16, 16, (pen) => {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const [dx, dy] = [Math.min(x, 15 - x), Math.min(y, 15 - y)];
        if (dx + dy < 2) continue;
        if (dx === 0 || dy === 0 || dx + dy === 2) pen.fill(colors.line, x, y);
        else if (y > 12) pen.fill(colors.dark, x, y);
        else if (sign[y - 4]?.[x - 4] === '#') pen.fill(colors.sign, x, y);
        else pen.fill(x === 1 || y === 1 ? colors.light : colors.face, x, y);
      }
    }
  });

/** @param {Colors} colors @param {Colors} [forA] @returns {Record<keyof typeof SIGNS, import('./picture.js').Picture>} */
const keys = (colors, forA = colors) => ({
  up: key(SIGNS.up, colors), left: key(SIGNS.left, colors), right: key(SIGNS.right, colors), down: key(SIGNS.down, colors),
  a: key(SIGNS.a, forA), bag: key(SIGNS.bag, colors),
});

/** They go with the frames in frames.js. */
export const woodButtons = keys(
  { line: '#3a2408', face: '#94552a', light: '#c07a3e', dark: '#6b3a18', sign: '#f0dcae' },
  { line: '#3a2408', face: '#ffb347', light: '#ffd84d', dark: '#94552a', sign: '#3a2408' },
);
export const nightButtons = keys({ line: '#000000', face: '#16264f', light: '#7fa6e0', dark: '#1f4470', sign: '#d8ecff' });

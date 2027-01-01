// Mockup art: touch buttons, 16 x 16 each (own work, 0BSD).
import { paint } from '/art/picture.js';
const SIGNS = {
  up: ['...##...', '..####..', '.######.', '########', '...##...', '...##...'],
  down: ['...##...', '...##...', '########', '.######.', '..####..', '...##...'],
  left: ['...#....', '..##....', '.#######', '.#######', '..##....', '...#....'],
  right: ['....#...', '....##..', '#######.', '#######.', '....##..', '....#...'],
  a: ['..####..', '.##..##.', '.##..##.', '.######.', '.##..##.', '.##..##.'],
  bag: ['..####..', '.#....#.', '########', '###..###', '########', '########'],
};
const button = (sign, [line, face, light, dark, ink]) => paint(16, 16, (pen) => {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const [dx, dy] = [Math.min(x, 15 - x), Math.min(y, 15 - y)];
    if (dx + dy < 2) continue;
    const isEdge = dx === 0 || dy === 0 || dx + dy === 2;
    const mark = SIGNS[sign][y - 4]?.[x - 4] === '#';
    pen.fill(isEdge ? line : y > 12 ? dark : mark ? ink : y === 1 || x === 1 ? light : face, x, y);
  }
});
const WOOD = ['#3a2408', '#94552a', '#c07a3e', '#6b3a18', '#f0dcae'];
const GOLD = ['#3a2408', '#ffb347', '#ffd84d', '#94552a', '#3a2408'];
const NIGHT = ['#000000', '#16264f', '#7fa6e0', '#1f4470', '#d8ecff'];
export const buttons = [
  ...['up', 'left', 'right', 'down'].map((s) => button(s, WOOD)), button('a', GOLD), button('bag', WOOD),
  ...['up', 'left', 'right', 'down', 'a', 'bag'].map((s) => button(s, NIGHT)),
];

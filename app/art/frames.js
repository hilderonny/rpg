// Frames for the dialogues of the example game, nine tiles of 16 x 16 each: corners, edges, middle (own work, 0BSD).
import { cut, paint } from './picture.js';

/**
 * Paints a frame by the distance to its edges; the pattern repeats with every tile.
 * @param {(edge: number, dx: number, dy: number, x: number, y: number) => string|null} colorAt edge: distance to the nearest edge; dx, dy: to
 *   the nearest one on the sides, and above or below; x, y: within the tile; null: empty
 * @returns {import('./picture.js').Picture[]} row by row
 */
function frame(colorAt) {
  const whole = paint(48, 48, (pen) => {
    for (let y = 0; y < 48; y++) {
      for (let x = 0; x < 48; x++) {
        const [dx, dy] = [Math.min(x, 47 - x), Math.min(y, 47 - y)];
        const color = colorAt(Math.min(dx, dy), dx, dy, x % 16, y % 16);
        if (color) pen.fill(color, x, y);
      }
    }
  });
  return Array.from({ length: 9 }, (_, at) => cut(whole, (at % 3) * 16, Math.floor(at / 3) * 16, 16, 16));
}

const [LINE, BOARD, SHINE, NAIL] = ['#3a2408', '#94552a', '#c07a3e', '#6b3a18'];
const [PAPER, PAPER_DOT, PAPER_SHADE] = ['#f0dcae', '#e5c78f', '#d8b67a'];

/** Boards with golden corners around paper. */
export const woodFrame = frame((edge, dx, dy, x, y) => {
  if (dx + dy < 2) return null;
  if (dx < 7 && dy < 7) {
    if (edge === 0 || dx === 6 || dy === 6 || dx + dy < 3) return LINE;
    if (dx + dy < 5) return '#ffd84d';
    return dx === 3 && dy === 3 ? '#7a4a30' : '#ffb347';
  }
  if (edge === 0 || edge === 5) return LINE;
  if (edge === 1) return SHINE;
  if (edge < 5) return (dy < dx ? x : y) % 8 === 3 && edge === 3 ? NAIL : BOARD;
  if (edge === 6) return PAPER_SHADE;
  return (x * 7 + y * 5) % 32 === 3 ? PAPER_DOT : PAPER;
});

const [NIGHT, NIGHT_DOT, NIGHT_LINE] = ['#16264f', '#1f4470', '#000000'];

/** A thin light line around a night sky. */
export const nightFrame = frame((edge, dx, dy, x, y) => {
  if (dx + dy < 3) return null;
  if (edge === 0 || dx + dy === 3) return NIGHT_LINE;
  if (edge === 1 || dx + dy === 4) return '#d8ecff';
  if (edge === 2) return '#7fa6e0';
  if (edge === 3) return NIGHT_LINE;
  if (dx + dy === 11) return '#7fa6e0';
  return (y + x) % 16 === 5 && x % 4 === 1 ? NIGHT_DOT : NIGHT;
});

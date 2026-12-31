// Objects of the example game, 16 x 16 pixels each (own work, 0BSD).
import { paint } from './picture.js';
import { stone } from './world.js';

const INK = '#2b2233';
const DARK = '#17121f';
const [WOOD, WOOD_DARK, WOOD_LINE] = ['#8a5630', '#5f3a20', '#3a2418'];
const [RED, YELLOW] = ['#d8412f', '#ffd84d'];

/** @param {(pen: import('./picture.js').Pen) => void} drawWith */
const draw = (drawWith) => paint(16, 16, drawWith);

/** @param {string} light @param {number} top of the button */
const button = (light, top) =>
  draw((pen) => {
    pen.fill(INK, 3, 7, 10, 8);
    pen.fill('#8d929c', 4, 8, 8, 6);
    pen.fill('#b4b9c2', 4, 8, 8, 1);
    pen.fill('#6c717c', 4, 13, 8, 1);
    pen.fill(INK, 5, top, 6, 9 - top);
    pen.fill(light, 6, top + 1, 4, 8 - top);
  });

/** @param {number} x of the knob @param {string} knob */
const lever = (x, knob) =>
  draw((pen) => {
    pen.fill(INK, 3, 10, 10, 5);
    pen.fill('#8d929c', 4, 11, 8, 3);
    for (let i = 0; i < 7; i++) pen.fill(INK, Math.round(7 + ((x - 7) * i) / 6), 10 - i, 2, 1);
    pen.fill(INK, x - 1, 1, 5, 4);
    pen.fill(knob, x, 2, 3, 2);
  });

export const doorOpen = draw((pen) => {
  pen.draw(stone, 0, 0);
  pen.fill(WOOD_LINE, 3, 2, 10, 14);
  pen.fill(DARK, 4, 3, 8, 13);
  pen.fill(WOOD, 4, 3, 2, 13);
  pen.fill(WOOD_DARK, 5, 3, 1, 13);
});
export const buttonOff = button(RED, 3);
export const buttonOn = button(YELLOW, 6);
export const leverOff = lever(3, RED);
export const leverOn = lever(10, YELLOW);
export const sign = draw((pen) => {
  pen.fill(WOOD_DARK, 7, 9, 2, 6);
  pen.fill(WOOD_LINE, 1, 2, 14, 8);
  pen.fill('#b07a45', 2, 3, 12, 6);
  pen.fill(WOOD_DARK, 4, 4, 8, 1);
  pen.fill(WOOD_DARK, 4, 6, 6, 1);
});
/** A crevice, open to the cells above and below. */
export const crevice = draw((pen) => {
  pen.fill(DARK, 0, 0, 16, 16);
  for (let y = 0; y < 16; y++) {
    const [left, right] = [[2, 3], [3, 2], [3, 2], [2, 3]][(y >> 1) % 4];
    pen.fill(WOOD, 0, y, left);
    pen.fill(WOOD_DARK, left, y);
    pen.fill('#744526', 16 - right, y, right);
    pen.fill(WOOD_LINE, 15 - right, y);
  }
});
export const chestShut = draw((pen) => {
  pen.fill(WOOD_LINE, 1, 4, 14, 11);
  pen.fill('#a4652f', 2, 5, 12, 4);
  pen.fill(WOOD, 2, 10, 12, 4);
  pen.fill(YELLOW, 7, 8, 2, 4);
});
export const chestOpen = draw((pen) => {
  pen.fill(WOOD_LINE, 1, 1, 14, 14);
  pen.fill(WOOD_DARK, 2, 2, 12, 4);
  pen.fill(DARK, 2, 7, 12, 2);
  pen.fill(WOOD, 2, 10, 12, 4);
  pen.fill(YELLOW, 7, 10, 2, 2);
});

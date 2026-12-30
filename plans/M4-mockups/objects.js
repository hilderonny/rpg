// Example objects of the mockups, 16 x 16 pixels each.
import { paint } from '../../app/art/picture.js';
import { stone } from '../../app/art/world.js';
import { makeCanvas, toCanvas } from '../../app/ui/pictures.js';
import { T } from '../M2-mockups/scene.js';

const S = 16;
const draw = (work) => toCanvas(paint(S, S, work));
const post = (pen, light, y) => {
  pen.fill('#2b2233', 3, 7, 10, 8); pen.fill('#8d929c', 4, 8, 8, 6); pen.fill('#b4b9c2', 4, 8, 8, 1); pen.fill('#6c717c', 4, 13, 8, 1);
  pen.fill('#2b2233', 5, y, 6, 9 - y); pen.fill(light, 6, y + 1, 4, 8 - y);
};
const lever = (pen, x, knob) => {
  pen.fill('#2b2233', 3, 10, 10, 5); pen.fill('#8d929c', 4, 11, 8, 3);
  for (let i = 0; i < 7; i++) pen.fill('#2b2233', Math.round(7 + ((x - 7) * i) / 6), 10 - i, 2, 1);
  pen.fill('#2b2233', x - 1, 1, 5, 4); pen.fill(knob, x, 2, 3, 2);
};
export const O = {
  doorShut: T.door,
  doorOpen: draw((pen) => {
    pen.draw(stone, 0, 0);
    pen.fill('#3a2418', 3, 2, 10, 14); pen.fill('#17121f', 4, 3, 8, 13); pen.fill('#8a5630', 4, 3, 2, 13); pen.fill('#5f3a20', 5, 3, 1, 13);
  }),
  buttonOff: draw((pen) => post(pen, '#d8412f', 3)),
  buttonOn: draw((pen) => post(pen, '#ffd84d', 6)),
  leverOff: draw((pen) => lever(pen, 3, '#d8412f')),
  leverOn: draw((pen) => lever(pen, 10, '#ffd84d')),
  sign: draw((pen) => {
    pen.fill('#5f3a20', 7, 9, 2, 6); pen.fill('#3a2418', 1, 2, 14, 8); pen.fill('#b07a45', 2, 3, 12, 6);
    pen.fill('#5f3a20', 4, 4, 8, 1); pen.fill('#5f3a20', 4, 6, 6, 1);
  }),
  chestShut: draw((pen) => {
    pen.fill('#3a2418', 1, 4, 14, 11); pen.fill('#a4652f', 2, 5, 12, 4); pen.fill('#8a5630', 2, 10, 12, 4); pen.fill('#ffd84d', 7, 8, 2, 4);
  }),
  chestOpen: draw((pen) => {
    pen.fill('#3a2418', 1, 1, 14, 14); pen.fill('#5f3a20', 2, 2, 12, 4); pen.fill('#17121f', 2, 7, 12, 2); pen.fill('#8a5630', 2, 10, 12, 4); pen.fill('#ffd84d', 7, 10, 2, 2);
  }),
  blank: makeCanvas(S, S, () => {}),
};

// Example items of the mockups and what M7 adds to the world: 16 x 16 pixels each, swimmers 16 x 32.
import { fromRows, paint } from '../../app/art/picture.js';
import { makeCanvas, toCanvas } from '../../app/ui/pictures.js';

const C = { o: '#2b2233', y: '#ffd84d', g: '#c98f22', r: '#d8412f', d: '#94281f', l: '#7ac25a', w: '#f4ead0', b: '#8a5630', n: '#5f3a20', t: '#2fa39a', u: '#1d6f74', k: '#ffffff' };
const art = (rows) => toCanvas(paint(16, 16, (pen) => pen.draw(fromRows(rows, C), Math.floor((16 - rows[0].length) / 2), Math.floor((16 - rows.length) / 2))));
export const I = {
  flossen: art(['..oo......oo..', '.otto....otto.', '.otto....otto.', '.ouuo....ouuo.', '.otto....otto.', 'otttto..otttto', 'otutuo..otutuo', 'otutuo..otutuo', 'otutuo..otutuo', 'otutuo..otutuo', 'otttto..otttto', '.oooo....oooo.']),
  stiefel: art(['..ooooo.......', '..owwwo.......', '..obbbo.......', '..obbno.......', '..obbno.......', '..obbnooo.....', '..obbbbbboo...', '..obbbbbbbbo..', '..onnnnnnnno..', '.yyooooooooo..', 'yyy.yy..yy....', '.yy..yy..yy...']),
  laterne: art(['....oooo....', '...o....o...', '...o....o...', '..oooooooo..', '..oggggggo..', '..okyyyyko..', '..oyykkyyo..', '..oyykkyyo..', '..okyyyyko..', '..oggggggo..', '..oooooooo..']),
  schluessel: art(['..oooo......', '.oyyyyo.....', 'oyyooyyo....', 'oyo..oyooooo', 'oyo..oyyyyyo', 'oggooggogogo', '.oggggo.o.o.', '..oooo......']),
  apfel: art(['.....oo.....', '....onllo...', '.ooooooloo..', 'orrrroorrro.', 'orkrrrrrrrro', 'orkrrrrrrrdo', 'orrrrrrrrrdo', 'orrrrrrrrrdo', '.orrrrrrrdo.', '.orrrrrrddo.', '..oddoodoo..', '...oo..oo...']),
  brief: art(['oooooooooooooo', 'owwwwwwwwwwwwo', 'oowwwwwwwwwwoo', 'owoowwwwwwoowo', 'owwwoowwoowwwo', 'owwwwworwwwwwo', 'owwwwwrrwwwwwo', 'owwwwwwwwwwwwo', 'owwwwwwwwwwwwo', 'oooooooooooooo']),
};
/** A crevice, open to the cells above and below */
export const crevice = toCanvas(paint(16, 16, (pen) => {
  pen.fill('#17121f', 0, 0, 16, 16);
  for (let y = 0; y < 16; y++) { const a = [2, 3, 3, 2][(y >> 1) % 4], b = [3, 2, 2, 3][(y >> 1) % 4]; pen.fill('#8a5630', 0, y, a, 1); pen.fill('#5f3a20', a, y, 1, 1); pen.fill('#744526', 16 - b, y, b, 1); pen.fill('#3a2418', 15 - b, y, 1, 1); }
}));
/** A swimming figure: the upper half, sunk to the shoulders, with foam */
export const swimmer = (figure, step = 0) => makeCanvas(16, 32, (g) => {
  g.drawImage(figure, 0, 16, 16, 9, 0, 21, 16, 9);
  g.fillStyle = '#d8f0ff'; g.fillRect(2 - step, 30, 4, 1); g.fillRect(10 + step, 30, 4, 1); g.fillRect(4, 31 - step, 8, 1);
});

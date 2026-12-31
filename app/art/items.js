// Items of the example game, 16 x 16 pixels each (own work, 0BSD).
import { fromRows, paint } from './picture.js';

const COLORS = {
  o: '#2b2233', y: '#ffd84d', g: '#c98f22', r: '#d8412f', d: '#94281f',
  l: '#7ac25a', w: '#f4ead0', b: '#8a5630', n: '#5f3a20', t: '#2fa39a', u: '#1d6f74', k: '#ffffff'
};
/** In the middle of its tile. @param {string[]} rows */
const item = (rows) =>
  paint(16, 16, (pen) => pen.draw(fromRows(rows, COLORS), Math.floor((16 - rows[0].length) / 2), Math.floor((16 - rows.length) / 2)));

export const fins = item([
  '..oo......oo..',
  '.otto....otto.',
  '.otto....otto.',
  '.ouuo....ouuo.',
  '.otto....otto.',
  'otttto..otttto',
  'otutuo..otutuo',
  'otutuo..otutuo',
  'otutuo..otutuo',
  'otutuo..otutuo',
  'otttto..otttto',
  '.oooo....oooo.',
]);
export const boots = item([
  '..ooooo.......',
  '..owwwo.......',
  '..obbbo.......',
  '..obbno.......',
  '..obbno.......',
  '..obbnooo.....',
  '..obbbbbboo...',
  '..obbbbbbbbo..',
  '..onnnnnnnno..',
  '.yyooooooooo..',
  'yyy.yy..yy....',
  '.yy..yy..yy...',
]);
export const lantern = item([
  '....oooo....',
  '...o....o...',
  '...o....o...',
  '..oooooooo..',
  '..oggggggo..',
  '..okyyyyko..',
  '..oyykkyyo..',
  '..oyykkyyo..',
  '..okyyyyko..',
  '..oggggggo..',
  '..oooooooo..',
]);
export const key = item([
  '..oooo......',
  '.oyyyyo.....',
  'oyyooyyo....',
  'oyo..oyooooo',
  'oyo..oyyyyyo',
  'oggooggogogo',
  '.oggggo.o.o.',
  '..oooo......',
]);
export const apple = item([
  '.....oo.....',
  '....onllo...',
  '.ooooooloo..',
  'orrrroorrro.',
  'orkrrrrrrrro',
  'orkrrrrrrrdo',
  'orrrrrrrrrdo',
  'orrrrrrrrrdo',
  '.orrrrrrrdo.',
  '.orrrrrrddo.',
  '..oddoodoo..',
  '...oo..oo...',
]);
export const letter = item([
  'oooooooooooooo',
  'owwwwwwwwwwwwo',
  'oowwwwwwwwwwoo',
  'owoowwwwwwoowo',
  'owwwoowwoowwwo',
  'owwwwworwwwwwo',
  'owwwwwrrwwwwwo',
  'owwwwwwwwwwwwo',
  'owwwwwwwwwwwwo',
  'oooooooooooooo',
]);

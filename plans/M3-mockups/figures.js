// Example hero of the mockups: per direction stand, step, stand, step. 13 x 14 pixels in a tile of 16 x 32.
import { fromRows, paint } from '../../app/art/picture.js';
import { elder as elderArt } from '../../app/art/characters.js';
import { toCanvas } from '../../app/ui/pictures.js';

const COLORS = { o: '#2b2233', s: '#f0c090', h: '#6b3f22', r: '#c8412f', b: '#3465a4' };
const HAIR = ['....hhhhh....', '...hhhhhhh...', '...hhhhhhh...'];
const FRONT = [...HAIR, '...hsssssh...', '...sosssos...', '....sssss....'];
const BACK = [...HAIR, '...hhhhhhh...', '...hhhhhhh...', '....hhhhh....'];
const SIDE = [...HAIR, '...hhhssss...', '...hhsssos...', '....sssss....'];
const flip = (rows) => rows.map((row) => [...row].reverse().join(''));

const BODY = ['...rrrrrrr...', '..rrrrrrrrr..', '..srrrrrrrs..', '..s.rrrrr.s..'];
const BODY_STEP = ['...rrrrrrr...', '..rrrrrrrrr..', '..srrrrrrrs..', '....rrrrr.s..'];
const LEGS = ['....bbbbb....', '....bb.bb....', '....bb.bb....', '....oo.oo....'];
const LEGS_STEP = ['....bbbbb....', '....bb.bb....', '....bb.oo....', '....oo.......'];
const SIDE_BODY = ['....rrrrr....', '....rrrrr....', '....rrsrr....', '....rrsrr....'];
const SIDE_STEPS = [
  ['....rrrrr....', '....rrrrr....', '....rrrrs....', '....rrrrrs...', '....bbbbb....', '...bb..bb....', '..bb....bb...', '..oo....oo...'],
  ['....rrrrr....', '....rrrrr....', '....srrrr....', '...srrrrr....', '....bbbbb....', '....bb.bb....', '...bb...bb...', '...oo...oo...'],
];
const SIDE_LEGS = ['....bbbbb....', '.....bbb.....', '.....bbb.....', '.....ooo.....'];

const upright = (head) => {
  const stand = [...head, ...BODY, ...LEGS];
  const step = [...BODY_STEP, ...LEGS_STEP];
  return [stand, [...head, ...step], stand, [...head, ...flip(step)]];
};
const sideStand = [...SIDE, ...SIDE_BODY, ...SIDE_LEGS];
const right = [sideStand, [...SIDE, ...SIDE_STEPS[0]], sideStand, [...SIDE, ...SIDE_STEPS[1]]];
const inTile = (picture) => toCanvas(paint(16, 32, (pen) => pen.draw(picture, 1, 31 - picture.height)));
const tiles = (list) => list.map((rows) => inTile(fromRows(rows, COLORS)));

export const hero = { down: tiles(upright(FRONT)), up: tiles(upright(BACK)), right: tiles(right), left: tiles(right.map(flip)) };
export const elder = inTile(elderArt);

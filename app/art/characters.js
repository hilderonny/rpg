// Characters of the example game (own work, 0BSD).
import { fromRows } from './picture.js';

const COLORS = {
  o: '#2b2233', s: '#f0c090', h: '#6b3f22', r: '#c8412f', b: '#3465a4', e: '#c9ccd1', l: '#ffffff', p: '#7a4fa0',
  P: '#5e3a80',
};
const WIDTH = 13;

// The hero looks in four directions, each with stand, step, stand, step with the other foot.
const HAIR = ['....hhhhh....', '...hhhhhhh...', '...hhhhhhh...'];
const FRONT = [...HAIR, '...hsssssh...', '...sosssos...', '....sssss....'];
const BACK = [...HAIR, '...hhhhhhh...', '...hhhhhhh...', '....hhhhh....'];
const SIDE = [...HAIR, '...hhhssss...', '...hhsssos...', '....sssss....'];
/** @param {string[]} rows */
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

/** @param {string[]} head */
const upright = (head) => {
  const stand = [...head, ...BODY, ...LEGS];
  const step = [...BODY_STEP, ...LEGS_STEP];
  return [stand, [...head, ...step], stand, [...head, ...flip(step)]];
};
const sideStand = [...SIDE, ...SIDE_BODY, ...SIDE_LEGS];
const right = [sideStand, [...SIDE, ...SIDE_STEPS[0]], sideStand, [...SIDE, ...SIDE_STEPS[1]]];
const pictures = (list) => list.map((rows) => fromRows(rows, COLORS, WIDTH));

/** @type {Record<import('../domain/game.js').Direction, import('./picture.js').Picture[]>} */
export const heroLooks = {
  down: pictures(upright(FRONT)), up: pictures(upright(BACK)), right: pictures(right), left: pictures(right.map(flip)),
};
export const hero = heroLooks.down[0];

export const elder = fromRows(
  ['....eeeeee......', '...eeeeeeee.....', '...essssse......', '...sosssos......', '...sssssss......', '....lllll.......', '...pplllpp......', '..ppppppppp.....', '..sppppppps.....', '..s.ppppp.s.....', '...ppppppp......', '...pPpppPp......', '...ppppppp......', '....oo.oo.......'],
  COLORS,
  WIDTH,
);

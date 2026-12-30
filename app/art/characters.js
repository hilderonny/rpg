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
/** The hero in other clothes. @param {Partial<typeof COLORS>} [colors] h: hair, r: shirt, b: trousers @returns {Record<import('../domain/game.js').Direction, import('./picture.js').Picture[]>} */
function dressed(colors) {
  const pictures = (/** @type {string[][]} */ list) => list.map((rows) => fromRows(rows, { ...COLORS, ...colors }, WIDTH));
  return { down: pictures(upright(FRONT)), up: pictures(upright(BACK)), right: pictures(right), left: pictures(right.map(flip)) };
}
export const heroLooks = dressed();
export const fisherLooks = dressed({ h: '#d9a441', r: '#2f8f8a', b: '#5a4a3a' });
export const childLooks = dressed({ h: '#2b2233', r: '#e0a92e', b: '#7a4fa0' });
/** From the front she has a picture of her own. */
export const elderLooks = dressed({ h: COLORS.e, r: COLORS.p, b: COLORS.P });
export const hero = heroLooks.down[0];

export const elder = fromRows(
  ['....eeeeee......', '...eeeeeeee.....', '...essssse......', '...sosssos......', '...sssssss......', '....lllll.......', '...pplllpp......', '..ppppppppp.....', '..sppppppps.....', '..s.ppppp.s.....', '...ppppppp......', '...pPpppPp......', '...ppppppp......', '....oo.oo.......'],
  COLORS,
  WIDTH,
);

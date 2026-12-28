// Characters of the example game (own work, 0BSD).
import { fromRows } from './picture.js';

const COLORS = {
  o: '#2b2233', s: '#f0c090', h: '#6b3f22', r: '#c8412f', b: '#3465a4', e: '#c9ccd1', l: '#ffffff', p: '#7a4fa0',
  P: '#5e3a80',
};
const WIDTH = 13;

export const hero = fromRows(
  ['....hhhhhh......', '...hhhhhhhh.....', '...hssssssh.....', '...hsosshos.....', '...sssssss......', '....sssss.......', '...rrrrrrr......', '..rrrrrrrrr.....', '..srrrrrrrs.....', '..s.rrrrr.s.....', '....bbbbb.......', '....bb.bb.......', '....bb.bb.......', '....oo.oo.......'],
  COLORS,
  WIDTH,
);

export const elder = fromRows(
  ['....eeeeee......', '...eeeeeeee.....', '...essssse......', '...sosssos......', '...sssssss......', '....lllll.......', '...pplllpp......', '..ppppppppp.....', '..sppppppps.....', '..s.ppppp.s.....', '...ppppppp......', '...pPpppPp......', '...ppppppp......', '....oo.oo.......'],
  COLORS,
  WIDTH,
);

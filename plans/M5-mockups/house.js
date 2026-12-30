// Second world of the mockups: the inside of the house, 10 x 8 cells.
import { paint } from '../../app/art/picture.js';
import { makeCanvas, toCanvas } from '../../app/ui/pictures.js';
import { T } from '../M2-mockups/scene.js';

export const W = 10, H = 8, S = 16;
export const EXIT = [4, 7];
const draw = (work) => toCanvas(paint(S, S, work));
const rug = draw((pen) => { pen.fill('#8c2f39', 0, 0, S, S); pen.fill('#c9545a', 2, 2, 12, 12); pen.fill('#ffd84d', 6, 6, 4, 4); });
const table = draw((pen) => { pen.fill('#3a2418', 0, 2, S, 11); pen.fill('#b07a45', 1, 3, 14, 7); pen.fill('#8a5630', 1, 10, 14, 2); pen.fill('#3a2418', 1, 13, 3, 3); pen.fill('#3a2418', 12, 13, 3, 3); pen.fill('#e9edf7', 6, 4, 4, 4); });
const bedTop = draw((pen) => { pen.fill('#3a2418', 0, 1, S, 15); pen.fill('#8a5630', 1, 2, 14, 3); pen.fill('#e9edf7', 2, 6, 12, 7); pen.fill('#3f6fb5', 1, 13, 14, 3); });
const bedEnd = draw((pen) => { pen.fill('#3a2418', 0, 0, S, 14); pen.fill('#3f6fb5', 1, 0, 14, 10); pen.fill('#5b8bd0', 1, 1, 14, 2); pen.fill('#8a5630', 1, 10, 14, 3); });
const mat = draw((pen) => { pen.fill('#17121f', 0, 0, S, S); pen.fill('#d9c07a', 1, 1, 14, 10); pen.fill('#a98d4a', 1, 4, 14, 1); pen.fill('#a98d4a', 1, 8, 14, 1); });
const THINGS = [[bedTop, 8, 2], [bedEnd, 8, 3], [table, 2, 3], [T.fire[0], 5, 2]];
const isWall = (x, y) => (x === 0 || y < 2 || x === W - 1 || y === H - 1) && !(x === EXIT[0] && y === EXIT[1]);
export const isBlocked = (x, y) => isWall(x, y) || THINGS.some(([, a, b]) => a === x && b === y);
export const house = makeCanvas(W * S, H * S, (g) => {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) g.drawImage(isWall(x, y) ? T.stone : T.planks, x * S, y * S);
  g.fillStyle = '#10122a90'; g.fillRect(0, 0, W * S, S); g.fillRect(0, S, S, H * S); g.fillRect((W - 1) * S, S, S, H * S);
  for (const x of [4, 5]) for (const y of [4, 5]) g.drawImage(rug, x * S, y * S);
  for (const [tile, x, y] of THINGS) g.drawImage(tile, x * S, y * S);
  g.drawImage(mat, EXIT[0] * S, EXIT[1] * S);
});

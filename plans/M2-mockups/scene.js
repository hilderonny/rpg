// Example world of the mockups, one canvas per layer. Tiles come from the app's own art.
import { fromRows, paint } from '../../app/art/picture.js';
import { fire, flowers, grass, path, pathEdges, planks, roof, stone, tree, water } from '../../app/art/world.js';
import { makeCanvas, toCanvas } from '../../app/ui/pictures.js';

export const W = 24, H = 26, S = 16;
const c = (picture) => toCanvas(picture);
const T = { grass: grass.map(c), flowers: c(flowers), path: c(path), edges: pathEdges.map(c), water: water.map(c), stone: c(stone), planks: c(planks), roof: c(roof), fire: fire.map(c), tree: c(tree) };
T.cliff = c(paint(S, S, (pen) => {
  pen.fill('#744526', 0, 0, S, S);
  for (let x = 0; x < S; x++) {
    pen.fill('#6fae52', x, 0, 1, 3 + ((x * 5) % 3));
    pen.fill('#4c8a3c', x, 3 + ((x * 5) % 3), 1, 1);
    if (x % 4 === 1) pen.fill('#5f3a20', x, 7, 1, 7);
    if (x % 5 === 3) pen.fill('#8a5630', x, 6, 1, 6);
  }
  pen.fill('#3a2418', 0, 14, S, 2);
}));
T.door = c(paint(S, S, (pen) => {
  pen.draw(stone, 0, 0);
  pen.fill('#3a2418', 3, 2, 10, 14); pen.fill('#8a5630', 4, 3, 8, 13); pen.fill('#5f3a20', 7, 3, 1, 13); pen.fill('#ffd84d', 10, 9, 1, 2);
}));
export { T };

const inPath = (x, y) => y === 9 || y === 10 || ((x === 5 || x === 6) && y >= 6 && y < 9);
export const isWater = (x, y) => (x === 17 || x === 18) && !(y === 9 || y === 10) ;
export const TREES = [[10, 2], [20, 3], [13, 4], [20, 11], [0, 4], [2, 15], [8, 17], [13, 14], [20, 19]];
export const isCliff = (x, y) => y === 12 && x <= 13;

export const ground = makeCanvas(W * S, H * S, (g) => {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const at = (tile) => g.drawImage(tile, x * S, y * S);
    if (x === 17 || x === 18) {
      at(T.water[(y + x) % 4]);
      g.fillStyle = '#2f6ba6';
      g.fillRect(x === 17 ? x * S : x * S + 14, y * S, 2, S);
    } else if (inPath(x, y)) {
      at(y === 9 && x !== 5 && x !== 6 ? T.edges[0] : y === 10 ? T.edges[1] : y < 9 ? T.edges[x === 5 ? 2 : 3] : T.path);
    } else at((x * 7 + y * 5) % 11 === 3 ? T.flowers : T.grass[(x * 3 + y * 7) % 3]);
  }
});
export const objects = makeCanvas(W * S, H * S, (g) => {
  const at = (tile, x, y) => g.drawImage(tile, x * S, y * S);
  for (let x = 17; x < 19; x++) for (const y of [9, 10]) at(T.planks, x, y);
  g.fillStyle = '#3a2418'; g.fillRect(17 * S, 9 * S, 32, 2); g.fillRect(17 * S, 11 * S - 2, 32, 2);
  for (let x = 3; x < 9; x++) at(x === 5 ? T.door : T.stone, x, 5);
  at(T.fire[0], 11, 7);
  for (let x = 0; x <= 13; x++) at(T.cliff, x, 12);
  for (const [x, y] of TREES) g.drawImage(T.tree, 0, 48, 48, 16, x * S, (y + 3) * S, 48, 16);
});
export const tops = makeCanvas(W * S, H * S, (g) => {
  for (let x = 3; x < 9; x++) for (let y = 2; y < 5; y++) g.drawImage(T.roof, x * S, y * S);
  g.fillStyle = '#4a1420'; g.fillRect(48, 32, 96, 2); g.fillRect(48, 78, 96, 2);
  for (const [x, y] of TREES) g.drawImage(T.tree, 0, 0, 48, 48, x * S, y * S, 48, 48);
});
export const clouds = makeCanvas(W * S, H * S, (g) => {
  g.fillStyle = '#ffffff';
  for (const [cx, cy, k] of [[60, 40, 1], [250, 84, 1.3], [330, 214, 1], [110, 224, .9], [220, 340, 1.2]])
    for (let y = -20; y < 20; y += 2) for (let x = -44; x < 44; x += 2)
      if ([[0, 0, 20, 11], [-18, 4, 16, 8], [18, 3, 18, 9], [4, -6, 13, 9]].some(([a, b, r, q]) => ((x / k - a) / r) ** 2 + ((y / k - b) / q) ** 2 < 1)) g.fillRect(cx + x, cy + y, 2, 2);
});
/** blocked cells of the layer "Objekte" */
export const blocked = (x, y) => isWater(x, y) || (y === 5 && x >= 3 && x < 9 && x !== 5) || (y >= 3 && y < 5 && x >= 3 && x < 9) || (x === 11 && y === 7) || TREES.some(([a, b]) => x === a + 1 && y === b + 3);

// New pixel icons, 12 x 12
const EYE = ['............', '............', '...######...', '..#xxxxxx#..', '.#xx####xx#.', '#xxx####xxx#', '#xxx####xxx#', '.#xx####xx#.', '..#xxxxxx#..', '...######...', '............', '............'];
export const ICONS = {
  eye: EYE,
  closed: ['............', '............', '............', '............', '#..........#', '.#........#.', '..########..', '.#..#..#..#.', '....#..#....', '............', '............', '............'],
  walk: ['............', '..##........', '.####...##..', '.####..####.', '.####..####.', '..##...####.', '........##..', '..##........', '..##...##...', '.......##...', '............', '............'],
  play: ['............', '..##........', '..####......', '..######....', '..########..', '..#########.', '..#########.', '..########..', '..######....', '..####......', '..##........', '............'],
  flag: ['..#.........', '..#ooo......', '..#oooooo...', '..#oooooooo.', '..#oooooo...', '..#ooo......', '..#.........', '..#.........', '..#.........', '..#.........', '.###........', '............'],
  grid: ['###########.', '#..#...#..#.', '#..#...#..#.', '###########.', '#..#...#..#.', '#..#...#..#.', '#..#...#..#.', '###########.', '#..#...#..#.', '#..#...#..#.', '###########.', '............'],
  layers: ['.....##.....', '...##++##...', '.##++++++##.', '#++++++++++#', '.##++++++##.', '#..##++##..#', '.##..##..##.', '#..##..##..#', '.##..##..##.', '...##..##...', '.....##.....', '............'],
  stamp: ['....###.....', '...#+++#....', '...#+++#....', '....#+#.....', '....#+#.....', '..##+++##...', '.#+++++++#..', '.#########..', '............', '.ooooooooo..', '............', '............'],
};
const INK = { '#': '#262a52', '+': '#ffc64a', o: '#ef7a5a', x: '#e9edf7' };
export const icon = (name, ink) => makeCanvas(12, 12, (g) => ICONS[name].forEach((row, y) => [...row].forEach((char, x) => {
  if (!INK[char]) return;
  g.fillStyle = char === '#' && ink ? ink : INK[char];
  g.fillRect(x, y, 1, 1);
})));

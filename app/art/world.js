// World tiles of the example game (own work, 0BSD).
import { cut, fromRows, paint, randomFrom } from './picture.js';

const SIZE = 16;
const COLORS = {
  o: '#3a2418', w: '#8a5630', W: '#5f3a20', e: '#8b8f96', E: '#5d626b', r: '#d6432b', a: '#f08a24',
  y: '#ffd84d', l: '#fff3b0', g: '#6fae52', G: '#4c8a3c', d: '#3b6f33', s: '#d8b67a', S: '#c19c60',
  b: '#3f86c6', B: '#2f6ba6', c: '#9fd0ee', R: '#a23b2c', p: '#e79ab0',
};
const LIGHT_GREEN = '#83bf63';

const FIREWOOD = [
  ...Array(11).fill('................'),
  '..ww........ww..',
  '..WwwwwwwwwwwW..',
  '.eeWwwWWWWwwWee.',
  '.eEEeeEEEEeeEEe.',
  '..EE..EEEE..EE..',
];
const FLAMES = [
  ['.......r........', '......rr..r.....', '......rar.r.....', '.....raar.......', '....rraaarr.....', '....raayaar.....', '...rraayyaarr...', '...raayyyyaar...', '...raaylyyaar...', '....raylllar....', '....rraylyarr...'],
  ['................', '........r.......', '....r..rr.......', '.......raar.....', '.....rraaar.....', '....rraayarr....', '....raayyaar....', '...rraayyyaar...', '...raayylyaar...', '...rraylllar....', '....rraylyar....'],
  ['.....r..........', '.....r..r.......', '.......rr.......', '......raar......', '....r.raaarr....', '....rraayaar....', '...rraayyyar....', '...raayyyaarr...', '...raaylyyaar...', '....raylllarr...', '.....raylyar....'],
  ['................', '......r.........', '......rr..r.....', '.....raar.......', '.....raaarr.....', '....raayaar.....', '...rraayyaar....', '...raayyyyarr...', '....raaylyaar...', '....rrylllaar...', '....rraylyar....'],
];

const tile = (drawWith) => paint(SIZE, SIZE, drawWith);

const dots = (ground, colors, count, seed) =>
  tile((pen) => {
    const random = randomFrom(seed);
    pen.fill(ground, 0, 0, SIZE, SIZE);
    for (let i = 0; i < count; i++) {
      const color = colors[Math.floor(random() * colors.length)];
      const x = Math.floor(random() * SIZE);
      const y = Math.floor(random() * SIZE);
      pen.fill(color, x, y, 1, random() > 0.5 ? 2 : 1);
    }
  });

const grassWith = (seed) => dots(COLORS.g, [COLORS.G, LIGHT_GREEN], 16, seed);

/** Path with an uneven grass border on one side. */
const pathEdge = (side) =>
  tile((pen) => {
    const border = grassWith(9);
    pen.draw(path, 0, 0);
    for (let i = 0; i < SIZE; i++) {
      const depth = 4 + ((i * 7) % 3);
      if (side === 'north') pen.draw(cut(border, i, 0, 1, depth), i, 0);
      if (side === 'south') pen.draw(cut(border, i, 0, 1, depth), i, SIZE - depth);
      if (side === 'west') pen.draw(cut(border, 0, i, depth, 1), 0, i);
      if (side === 'east') pen.draw(cut(border, 0, i, depth, 1), SIZE - depth, i);
    }
  });

const waterAt = (shift) =>
  tile((pen) => {
    pen.fill(COLORS.b, 0, 0, SIZE, SIZE);
    [[1, 2, 5], [9, 5, 4], [3, 9, 4], [11, 12, 4], [6, 14, 3]].forEach(([x, y, length], row) => {
      const direction = row % 2 ? -1 : 1;
      for (let i = 0; i < length; i++) {
        pen.fill(row % 2 ? COLORS.B : COLORS.c, (x + i + shift * direction + SIZE) % SIZE, y);
      }
    });
  });

export const grass = [1, 2, 3].map(grassWith);

export const flowers = tile((pen) => {
  pen.draw(grassWith(4), 0, 0);
  [[3, 4, COLORS.p], [10, 3, COLORS.y], [6, 10, '#ffffff'], [12, 11, COLORS.p]].forEach(([x, y, color]) => {
    pen.fill(color, x - 1, y, 3, 1);
    pen.fill(color, x, y - 1, 1, 3);
    pen.fill(COLORS.a, x, y);
  });
});

export const path = dots(COLORS.s, [COLORS.S, '#e5c78f'], 14, 5);
export const pathEdges = ['north', 'south', 'west', 'east'].map(pathEdge);

/** Four steps of one animation. */
export const water = [0, 2, 4, 6].map(waterAt);

export const stone = tile((pen) => {
  pen.fill(COLORS.E, 0, 0, SIZE, SIZE);
  [[0, 0, 7, 4], [8, 0, 8, 4], [0, 5, 4, 4], [5, 5, 7, 4], [13, 5, 3, 4], [0, 10, 8, 5], [9, 10, 7, 5]].forEach(
    ([x, y, width, height]) => {
      pen.fill(COLORS.e, x, y, width, height);
      pen.fill('#a4a8ae', x, y, width, 1);
    },
  );
});

/** The same stones without light, where a room ends. */
export const darkStone = tile((pen) => {
  pen.fill('#1f1a24', 0, 0, SIZE, SIZE);
  stone.pixels.forEach((slot, at) => {
    if (slot !== stone.pixels[4 * SIZE]) pen.fill('#4a4553', at % SIZE, Math.floor(at / SIZE));
  });
});

export const planks = tile((pen) => {
  pen.fill(COLORS.w, 0, 0, SIZE, SIZE);
  [3, 7, 11, 15].forEach((y) => pen.fill(COLORS.W, 0, y, SIZE, 1));
  [[4, 0], [11, 4], [6, 8], [13, 12]].forEach(([x, y]) => pen.fill(COLORS.W, x, y, 1, 3));
});

export const roof = tile((pen) => {
  pen.fill(COLORS.R, 0, 0, SIZE, SIZE);
  for (let row = 0; row < 4; row++) {
    pen.fill('#7c2a1f', 0, row * 4 + 3, SIZE, 1);
    for (let i = 0; i < 4; i++) pen.fill('#7c2a1f', (i * 4 + (row % 2) * 2) % SIZE, row * 4, 1, 3);
  }
});

/** Campfire, four steps of one animation. */
export const fire = FLAMES.map((flame) =>
  tile((pen) => {
    pen.draw(fromRows(FIREWOOD, COLORS), 0, 0);
    pen.draw(fromRows(flame, COLORS), 0, 0);
  }),
);

export const cliff = tile((pen) => {
  pen.fill('#744526', 0, 0, SIZE, SIZE);
  for (let x = 0; x < SIZE; x++) {
    const depth = 3 + ((x * 5) % 3);
    pen.fill(COLORS.g, x, 0, 1, depth);
    pen.fill(COLORS.G, x, depth, 1, 1);
    if (x % 4 === 1) pen.fill(COLORS.W, x, 7, 1, 7);
    if (x % 5 === 3) pen.fill(COLORS.w, x, 6, 1, 6);
  }
  pen.fill(COLORS.o, 0, 14, SIZE, 2);
});

export const door = tile((pen) => {
  pen.draw(stone, 0, 0);
  pen.fill(COLORS.o, 3, 2, 10, 14);
  pen.fill(COLORS.w, 4, 3, 8, 13);
  pen.fill(COLORS.W, 7, 3, 1, 13);
  pen.fill(COLORS.y, 10, 9, 1, 2);
});

/** 4 x 2 tiles. */
export const cloud = paint(64, 32, (pen) => {
  const puffs = [[32, 18, 20, 11], [14, 21, 13, 8], [49, 21, 14, 8], [37, 12, 13, 10]];
  for (let y = 0; y < 32; y += 2) {
    for (let x = 0; x < 64; x += 2) {
      if (puffs.some(([cx, cy, w, h]) => ((x - cx) / w) ** 2 + ((y - cy) / h) ** 2 < 1)) pen.fill('#ffffff', x, y, 2, 2);
    }
  }
});

/** 3 x 4 tiles. */
export const tree = paint(48, 64, (pen) => {
  const random = randomFrom(11);
  for (let y = 36; y < 62; y++) {
    for (let x = 0; x < 48; x++) {
      const half = y > 56 ? 6 + (y - 56) : 5;
      if (Math.abs(x - 23.5) >= half) continue;
      pen.fill(x < 21 ? COLORS.w : x > 26 || x % 4 === 0 ? COLORS.W : '#744526', x, y);
    }
  }
  const crowns = [[24, 15, 14], [12, 24, 11], [36, 24, 11], [24, 30, 14], [15, 34, 9], [33, 34, 9]];
  for (let y = 0; y < 46; y++) {
    for (let x = 0; x < 48; x++) {
      let shade = Infinity;
      for (const [cx, cy, radius] of crowns) {
        const distance = Math.hypot(x - cx, y - cy) / radius;
        if (distance <= 1) shade = Math.min(shade, (x - cx) * 0.035 + (y - cy) * 0.05 + distance * 0.35);
      }
      if (shade === Infinity) continue;
      shade += (random() - 0.5) * 0.45;
      const color = shade < -0.12 ? LIGHT_GREEN : shade < 0.35 ? COLORS.g : shade < 0.75 ? COLORS.G : COLORS.d;
      pen.fill(color, x, y);
    }
  }
});

// Inside a house

const LINE = COLORS.o;

export const rug = tile((pen) => {
  pen.fill(COLORS.R, 0, 0, SIZE, SIZE);
  pen.fill('#b0447c', 2, 2, 12, 12);
  pen.fill(COLORS.y, 6, 6, 4, 4);
});

export const table = tile((pen) => {
  pen.fill(LINE, 0, 2, SIZE, 11);
  pen.fill('#a0623f', 1, 3, 14, 7);
  pen.fill(COLORS.w, 1, 10, 14, 2);
  pen.fill(LINE, 1, 13, 3, 3);
  pen.fill(LINE, 12, 13, 3, 3);
  pen.fill('#e6f5ff', 6, 4, 4, 4);
});

/** Head and foot of a bed, one above the other. */
export const bed = [
  tile((pen) => {
    pen.fill(LINE, 0, 1, SIZE, 15);
    pen.fill(COLORS.w, 1, 2, 14, 3);
    pen.fill('#e6f5ff', 2, 6, 12, 7);
    pen.fill(COLORS.B, 1, 13, 14, 3);
  }),
  tile((pen) => {
    pen.fill(LINE, 0, 0, SIZE, 14);
    pen.fill(COLORS.B, 1, 0, 14, 10);
    pen.fill(COLORS.b, 1, 1, 14, 2);
    pen.fill(COLORS.w, 1, 10, 14, 3);
  }),
];

/** Lies in front of a dark way out. */
export const mat = tile((pen) => {
  pen.fill('#1f1a24', 0, 0, SIZE, SIZE);
  pen.fill(COLORS.s, 1, 1, 14, 10);
  pen.fill(COLORS.S, 1, 4, 14, 1);
  pen.fill(COLORS.S, 1, 8, 14, 1);
});

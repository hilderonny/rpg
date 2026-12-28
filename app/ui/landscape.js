// Pixel landscape: background of the start screen and covers of the games.
import { randomFrom } from '../art/picture.js';
import { elder, fire, hero, makeCanvas, tree, water } from './pictures.js';

/** @typedef {'day'|'night'|'evening'} Mood */

const MOODS = {
  day: {
    sky: ['#5fb4e8', '#7cc6ee', '#9cd7f2', '#bfe6f4', '#e2f3ee'],
    orb: '#fff6c8', cloud: '#ffffff', far: '#8fb9d6', middle: '#6f9fb8', hill: '#5d9a6a', wood: '#3f7a55',
    ground: ['#6fae52', '#4c8a3c', '#83bf63'],
  },
  night: {
    sky: ['#171a3c', '#20244f', '#2c2f66', '#40397a', '#5e4788'],
    orb: '#fdf3cf', cloud: '#4a4a8c', far: '#3a3a72', middle: '#2d2f61', hill: '#243a55', wood: '#182a42',
    ground: ['#2b5a4c', '#20463f', '#37705a'],
  },
  evening: {
    sky: ['#4a3a7c', '#7c4a8c', '#b95c86', '#ea7f6e', '#ffbf73'],
    orb: '#fff0b8', cloud: '#f7a58a', far: '#8d5788', middle: '#6a4278', hill: '#4b3767', wood: '#352a55',
    ground: ['#4d6b4a', '#38533f', '#64834f'],
  },
};
const MOOD_NAMES = /** @type {Mood[]} */ (Object.keys(MOODS));
/** Clouds as parts of width and height, size as a part of the height. */
const CLOUDS = [
  { x: 0.04, y: 0.24, size: 1 / 260 },
  { x: 0.62, y: 0.1, size: 1 / 300 },
  { x: 0.66, y: 0.3, size: 1 / 260 },
];
const DITHER = [[0.1, 0.6], [0.85, 0.35]];

/** Height of the horizon in a landscape. @param {number} height */
const horizon = (height) => Math.floor(height * 0.72);

/** @param {number} width @param {number} height @param {Mood} mood @param {number} seed @param {number} sun 0 to 1 */
const paintSky = (width, height, mood, seed, sun) =>
  makeCanvas(width, height, (context) => {
    const colors = MOODS[mood];
    const random = randomFrom(seed);
    const ground = horizon(height);
    const band = (ground * 0.95) / 5;
    for (let y = 0; y < ground; y++) {
      const step = Math.min(4, Math.floor(y / band));
      const blend = (y / band - step - 0.6) * 2.5;
      context.fillStyle = colors.sky[step];
      context.fillRect(0, y, width, 1);
      context.fillStyle = colors.sky[Math.min(4, step + 1)];
      for (let x = 0; x < width; x++) if (blend > DITHER[y % 2][x % 2]) context.fillRect(x, y, 1, 1);
    }
    if (mood !== 'day') {
      for (let i = 0; i < (width * height) / 900; i++) {
        context.fillStyle = random() > 0.7 ? '#ffffff' : '#c9c6f2';
        context.fillRect(Math.floor(random() * width), Math.floor(random() * ground * 0.55), 1, 1);
      }
    }
    const centerX = Math.floor(width * sun);
    const centerY = Math.floor(height * 0.17);
    const radius = Math.floor(Math.max(7, Math.min(height, width) * 0.05));
    context.fillStyle = colors.orb;
    for (let y = -radius; y <= radius; y++) {
      for (let x = -radius; x <= radius; x++) {
        const inShadow = mood === 'night' && (x - radius * 0.5) ** 2 + (y + radius * 0.3) ** 2 < radius * radius * 0.75;
        if (x * x + y * y <= radius * radius && !inShadow) context.fillRect(centerX + x, centerY + y, 1, 1);
      }
    }
  });

/** @param {CanvasRenderingContext2D} context @param {string} color @param {number} x @param {number} y @param {number} size */
function drawCloud(context, color, x, y, size) {
  context.fillStyle = color;
  for (const [dx, dy, length] of [[0, 0, 30], [5, -3, 18], [9, -6, 9], [-6, 3, 44]]) {
    context.fillRect(
      Math.floor(x + dx * size),
      Math.floor(y + dy * size),
      Math.floor(length * size),
      Math.max(1, Math.floor(3 * size)),
    );
  }
}

/** Distance in pixels the clouds have drifted. @param {CanvasRenderingContext2D} context @param {Mood} mood @param {number} drift */
function drawClouds(context, mood, drift) {
  const { width, height } = context.canvas;
  for (const cloud of CLOUDS) {
    const size = cloud.size * height;
    const margin = 45 * size;
    const x = ((cloud.x * width + drift + margin) % (width + 2 * margin)) - margin;
    drawCloud(context, MOODS[mood].cloud, x, cloud.y * height, size);
  }
}

/** Mountains, forest and meadow; the sky stays empty. @param {number} width @param {number} height @param {Mood} mood @param {number} seed */
const paintLand = (width, height, mood, seed) =>
  makeCanvas(width, height, (context) => {
    const colors = MOODS[mood];
    const random = randomFrom(seed);
    const ground = horizon(height);
    const ridge = (y, rise, length, color) => {
      const offset = random() * 9;
      context.fillStyle = color;
      for (let x = 0; x < width; x++) {
        const wave = Math.abs(Math.sin(x / length + offset)) * rise + Math.sin((x / length) * 2.7 + offset) * rise * 0.25;
        context.fillRect(x, Math.floor(y - wave), 1, height);
      }
    };
    const breadth = Math.max(width, height); // keeps mountains broad on narrow screens
    ridge(ground * 0.86, height * 0.24, breadth * 0.13, colors.far);
    ridge(ground * 0.93, height * 0.13, breadth * 0.09, colors.middle);
    ridge(ground * 0.98, height * 0.06, breadth * 0.17, colors.hill);
    context.fillStyle = colors.wood;
    for (let x = -6; x < width; x += 7 + random() * 6) {
      const size = Math.floor(height * 0.07 + random() * height * 0.07);
      drawPine(context, Math.floor(x), ground - size + 3, size);
    }
    context.fillStyle = colors.ground[0];
    context.fillRect(0, ground, width, height);
    for (let i = 0; i < (width * height) / 60; i++) {
      context.fillStyle = colors.ground[1 + Math.floor(random() * 2)];
      const x = Math.floor(random() * width);
      const y = Math.floor(ground + random() * (height - ground));
      context.fillRect(x, y, 1, random() > 0.5 ? 2 : 1);
    }
    context.fillStyle = colors.ground[2];
    for (let x = 0; x < width; x++) if (random() > 0.35) context.fillRect(x, ground - 1, 1, 1);
  });

/** @param {CanvasRenderingContext2D} context @param {number} x @param {number} y @param {number} size */
function drawPine(context, x, y, size) {
  for (let row = 0; row < size - 3; row++) {
    const half = Math.min(8, Math.floor((row % 9) * 0.55 + row * 0.16));
    context.fillRect(x + 8 - half, y + row, half * 2 + 1, 1);
  }
  context.fillRect(x + 7, y + size - 3, 3, 3);
}

/** Warm light around a fire. @param {CanvasRenderingContext2D} context @param {number} x @param {number} y @param {number} radius */
function drawGlow(context, x, y, radius) {
  context.fillStyle = 'rgba(255, 190, 90, 0.13)';
  for (const ring of [radius, (radius * 2) / 3, radius / 3]) {
    for (let row = -Math.floor(ring); row <= ring; row++) {
      const half = Math.floor(Math.sqrt(ring * ring - row * row));
      context.fillRect(x - half, y + row, half * 2, 1);
    }
  }
}

/**
 * Animated background of the start screen.
 * @param {number} width
 * @param {number} height
 * @returns {(context: CanvasRenderingContext2D, time: number) => void} draws one moment, time in ms
 */
export function createBackground(width, height) {
  const ground = horizon(height);
  const sky = paintSky(width, height, 'day', 17, 0.5);
  const land = paintLand(width, height, 'day', 17);
  const middle = Math.floor(width / 2);
  const front = land.getContext('2d');
  front?.drawImage(tree, 14, ground - 20);
  front?.drawImage(tree, width - 52, ground - 26);
  front?.drawImage(hero, middle - 32, ground + 30);
  front?.drawImage(elder, middle + 18, ground + 30);
  return (context, time) => {
    context.drawImage(sky, 0, 0);
    drawClouds(context, 'day', time / 700);
    context.drawImage(land, 0, 0);
    context.drawImage(fire[Math.floor(time / 250) % fire.length], middle - 8, ground + 28);
  };
}

/** Decorations of a cover, two for each mood. @type {Record<Mood, ((context: CanvasRenderingContext2D) => void)[]>} */
const DECORATIONS = {
  day: [
    (context) => {
      for (let i = 0; i < 4; i++) context.drawImage(water[i], 24 + i * 16, 38);
      context.drawImage(hero, 8, 30);
      context.drawImage(tree, 58, -10);
    },
    (context) => {
      context.drawImage(tree, -12, -14);
      context.drawImage(elder, 44, 31);
      context.drawImage(hero, 62, 33);
    },
  ],
  night: [
    (context) => {
      drawGlow(context, 60, 38, 20);
      context.drawImage(fire[0], 52, 28);
      context.drawImage(hero, 34, 30);
    },
    (context) => {
      for (let i = 0; i < 4; i++) context.drawImage(water[i], i * 16, 40);
      context.drawImage(elder, 68, 31);
    },
  ],
  evening: [
    (context) => {
      drawGlow(context, 46, 38, 18);
      context.drawImage(fire[1], 38, 28);
      context.drawImage(elder, 20, 30);
      context.drawImage(hero, 60, 30);
    },
    (context) => {
      context.drawImage(tree, 48, -12);
      context.drawImage(hero, 14, 31);
      context.drawImage(elder, 30, 32);
    },
  ],
};

/** Whole number from a text (FNV-1a). @param {string} text */
function hash(text) {
  let value = 2166136261;
  for (const char of text) value = Math.imul(value ^ /** @type {number} */ (char.codePointAt(0)), 16777619) >>> 0;
  return value;
}

/** Cover of a game: mood and shape follow from the id. @param {string} id */
export function createCover(id) {
  const value = hash(id);
  const mood = MOOD_NAMES[value % 3];
  const seed = 1 + (value % 1_000_003);
  return makeCanvas(88, 48, (context) => {
    context.drawImage(paintSky(88, 48, mood, seed, 0.8), 0, 0);
    drawClouds(context, mood, value % 88);
    context.drawImage(paintLand(88, 48, mood, seed), 0, 0);
    DECORATIONS[mood][(value >>> 8) & 1](context);
  });
}

// The supplied example game. It has a fixed id, so that its file replaces it on another device.
import { nightButtons, woodButtons } from '../art/buttons.js';
import { childLooks, elder, elderLooks, fisherLooks, heroLooks, swimmerLooks } from '../art/characters.js';
import { nightFrame, woodFrame } from '../art/frames.js';
import { apple, boots, fins, key, lantern, letter } from '../art/items.js';
import { cut, paint } from '../art/picture.js';
import { cave, evening, meadow } from '../art/songs.js';
import {
  buttonOff, buttonOn, chestOpen, chestShut, crevice, doorOpen, leverOff, leverOn, sign,
} from '../art/things.js';
import {
  bed, cliff, cloud, darkStone, door, fire, flowers, grass, mat, path, pathEdges, planks, roof, rug, stone, table, tree, water,
} from '../art/world.js';
import { BUTTONS } from './design.js';
import { DEFAULT_DURATION, DEFAULT_LOOK_DURATION, DEFAULT_STEP_TIME } from './game.js';
import { itemProperty } from './logic.js';
import { DEFAULT_PALETTE, EMPTY_SLOT, nearestSlot } from './palette.js';
import { PRESETS } from './sound.js';

/** @typedef {import('../art/picture.js').Picture} Picture */

export const EXAMPLE_ID = 'beispielspiel';

const SIZE = 16;

const TILESET_ID = 'dorf-und-wald';
const CHARACTERS_ID = 'dorfbewohner';
const SWIMMERS_ID = 'schwimmer';
const WORLD_ID = 'quellental';
const WIDTH = 28;
const HEIGHT = 26;
const HOUSE_ID = 'haus';
const HOUSE = { width: 10, height: 8 };
/** Where the mat lies, in front of the way out. */
const EXIT = { x: 4, y: 7 };
/** Upper left corners. */
const TREES = [[10, 2], [20, 3], [13, 4], [20, 11], [0, 4], [2, 15], [8, 17], [13, 14], [20, 19]];
const POND = { left: 16, top: 3, width: 4, height: 5 };
/** A cell of the pond with grass, where a chest stands. */
const ISLAND = { x: 18, y: 5 };
/** A corner behind a crevice; the cliff at its lower edge leads down again. */
const NOOK = { left: 24, bottom: 5 };
const CLOUDS = [[1, 1], [14, 4], [19, 12], [5, 13], [12, 20]];

const THINGS_ID = 'gegenstaende';
/** By tile id. @type {Record<string, Picture>} */
const THING_PICTURES = {
  flossen: fins, sprungstiefel: boots, laterne: lantern, schluessel: key, apfel: apple, brief: letter,
  'tuer-zu': door, 'tuer-offen': doorOpen, 'knopf-aus': buttonOff, 'knopf-an': buttonOn, 'hebel-aus': leverOff, 'hebel-an': leverOn,
  schild: sign, 'truhe-zu': chestShut, 'truhe-offen': chestOpen, klippe: cliff,
  fussmatte: mat, graben: crevice,
};

/** For the house, by tile id; behind all others in the tileset, because the ids of those count positions. @type {Record<string, Picture>} */
const HOUSE_PICTURES = {
  'mauer-dunkel': darkStone, teppich: rug, tisch: table, 'bett-oben': bed[0], 'bett-unten': bed[1],
};

const FRAMES_ID = 'rahmen';
const woodTile = (/** @type {number} */ field) => `holz-${field + 1}`;

const BUTTONS_ID = 'tasten';
const woodButton = (/** @type {import('./game.js').ButtonName} */ name) => ({ tilesetId: BUTTONS_ID, tileId: `holz-${name}` });

/** @typedef {import('./game.js').Direction} Direction */
/** @typedef {import('./game.js').Look['directions']} Directions */

/** Order of the hero's tiles. @type {Direction[]} */
const HERO_ORDER = ['down', 'up', 'right', 'left'];
/** The first tile keeps the id it had when there was only one. @param {Direction} direction @param {number} index */
const heroTile = (direction, index) => (direction === 'down' && index === 0 ? 'held' : `held-${direction}-${index + 1}`);
const ELDER_TILE = 'dorfaelteste';

/** @param {string} tileId @param {number} count @returns {import('./game.js').Cell} */
const lookAt = (tileId, count) => ({ tilesetId: CHARACTERS_ID, tileId, count, duration: DEFAULT_LOOK_DURATION });
/** @param {Direction} direction */
const walking = (direction) => lookAt(heroTile(direction, 0), heroLooks[direction].length);
/** @param {Direction} direction */
const swimming = (direction) => ({ tilesetId: SWIMMERS_ID, tileId: `schwimmer-${direction}-1`, count: swimmerLooks[direction].length, duration: DEFAULT_DURATION });
/** @param {(direction: Direction) => import('./game.js').Cell} cellOf @returns {Directions} */
const inAll = (cellOf) => ({ up: cellOf('up'), right: cellOf('right'), down: cellOf('down'), left: cellOf('left') });
/** Their ids are those that older games got. @param {Directions} directions @returns {import('./game.js').Look} */
const walkingLook = (directions) => ({ id: 'gehen', name: 'Gehen', stepTime: DEFAULT_STEP_TIME, movesStanding: false, directions });

/** Tiles behind those of the hero and the elder, by the beginning of their ids. @type {[string, typeof heroLooks, Direction[]][]} */
const MORE_LOOKS = [
  ['aelteste', elderLooks, ['up', 'right', 'left']], ['fischer', fisherLooks, HERO_ORDER], ['kind', childLooks, HERO_ORDER],
];
/** @param {string} name @returns {Directions} */
const walkingAs = (name) => inAll((direction) => lookAt(`${name}-${direction}-1`, heroLooks[direction].length));

/** @returns {import('./game.js').Game} */
export function createExample() {
  const single = [
    ...grass, flowers, path, ...pathEdges, ...water, stone, planks, roof, cliff, door, ...fire,
  ];
  const idOf = (/** @type {Picture} */ picture) => `dorf-${single.indexOf(picture) + 1}`;
  const treeParts = partsOf('baum', tree);
  const cloudParts = partsOf('wolke', cloud);
  const tiles = [
    ...single.map((picture) => ({ id: idOf(picture), pixels: picture.pixels })),
    ...[...treeParts, ...cloudParts].map(({ id, pixels }) => ({ id, pixels })),
    ...Object.entries(HOUSE_PICTURES).map(([id, { pixels }]) => ({ id, pixels })),
  ];
  return {
    id: EXAMPLE_ID,
    name: 'Beispielspiel',
    palette: [...DEFAULT_PALETTE],
    tilesets: [
      { id: TILESET_ID, name: 'Dorf und Wald', usage: 'world', tileWidth: SIZE, tileHeight: SIZE, tiles },
      {
        id: THINGS_ID, name: 'Gegenstände', usage: 'world', tileWidth: SIZE, tileHeight: SIZE,
        tiles: Object.entries(THING_PICTURES).map(([id, { pixels }]) => ({ id, pixels })),
      },
      {
        id: CHARACTERS_ID,
        name: 'Dorfbewohner',
        usage: 'character',
        tileWidth: SIZE,
        tileHeight: 2 * SIZE,
        tiles: [
          ...HERO_ORDER.flatMap((direction) =>
            heroLooks[direction].map((picture, index) => ({ id: heroTile(direction, index), pixels: standing(picture).pixels })),
          ),
          { id: ELDER_TILE, pixels: standing(elder).pixels },
          ...MORE_LOOKS.flatMap(([name, looks, directions]) =>
            directions.flatMap((direction) =>
              looks[direction].map((picture, index) => ({ id: `${name}-${direction}-${index + 1}`, pixels: standing(picture).pixels })),
            ),
          ),
        ],
      },
      {
        id: FRAMES_ID, name: 'Rahmen', usage: 'world', tileWidth: SIZE, tileHeight: SIZE,
        tiles: [
          ...woodFrame.map(({ pixels }, field) => ({ id: woodTile(field), pixels })),
          ...nightFrame.map(({ pixels }, field) => ({ id: `nacht-${field + 1}`, pixels })),
        ],
      },
      {
        id: BUTTONS_ID, name: 'Tasten', usage: 'world', tileWidth: SIZE, tileHeight: SIZE,
        tiles: [
          ...BUTTONS.map((name) => ({ id: woodButton(name).tileId, pixels: woodButtons[name].pixels })),
          ...BUTTONS.map((name) => ({ id: `nacht-${name}`, pixels: nightButtons[name].pixels })),
        ],
      },
      {
        id: SWIMMERS_ID, name: 'Schwimmer', usage: 'character', tileWidth: SIZE, tileHeight: 2 * SIZE,
        tiles: HERO_ORDER.flatMap((direction) => swimmerLooks[direction].map(({ pixels }, index) => ({ id: `schwimmer-${direction}-${index + 1}`, pixels }))),
      },
    ],
    worlds: [createValley(idOf, treeParts, cloudParts), createHouse(idOf)],
    start: { worldId: WORLD_ID, x: 6, y: 8, facing: 'down' },
    actors: createActors(),
    playerId: 'held',
    things: createThings({ tilesetId: TILESET_ID, tileId: idOf(water[0]), count: water.length, duration: DEFAULT_DURATION }),
    items: createItems(),
    sounds: Object.entries(SOUNDS).map(([id, name]) => ({ id, name, volume: 80, ...PRESETS.find((preset) => preset.name === name).recipe })),
    songs: [song('wiesenweg', 'Wiesenweg', meadow), song('tropfsteinhoehle', 'Tropfsteinhöhle', cave), song('abends-im-dorf', 'Abends im Dorf', evening)],
    design: {
      frame: woodFrame.map((_, field) => ({ tilesetId: FRAMES_ID, tileId: woodTile(field) })),
      textSlot: nearestSlot('#3a2408'), markSlot: nearestSlot('#ffb347'), font: 'round',
      buttons: {
        up: woodButton('up'), left: woodButton('left'), right: woodButton('right'), down: woodButton('down'), a: woodButton('a'), bag: woodButton('bag'),
      },
    },
  };
}

/** Sounds by id, each made from the preset of that name. @type {Record<string, string>} */
const SOUNDS = { knopf: 'Knopf', tuer: 'Tür', sprung: 'Sprung', fundstueck: 'Fundstück', fehler: 'Fehler', platschen: 'Platschen' };
/** @param {string} id @param {string} name @param {Uint8Array} midi @returns {import('./game.js').Song} */
const song = (id, name, midi) => ({ id, name, volume: 70, midi, range: null });

/** @typedef {{ id: string, x: number, y: number, pixels: Uint8Array }} Part  x and y in tiles */

/** Cuts a picture into tiles; empty parts are left out. @param {string} name @param {Picture} picture */
function partsOf(name, picture) {
  /** @type {Part[]} */
  const parts = [];
  for (let y = 0; y < picture.height / SIZE; y++) {
    for (let x = 0; x < picture.width / SIZE; x++) {
      const { pixels } = cut(picture, x * SIZE, y * SIZE, SIZE, SIZE);
      if (pixels.some((slot) => slot !== EMPTY_SLOT)) parts.push({ id: `${name}-${x + 1}-${y + 1}`, x, y, pixels });
    }
  }
  return parts;
}

/** Makes the layers of a world. @param {number} size number of cells */
const layersOf = (size) => (/** @type {string} */ id, /** @type {string} */ name, fields = {}) => ({
  id, name, opacity: 100, driftX: 0, driftY: 0, cells: Array(size).fill(null), ...fields,
});

/** Puts tiles into the layers of a world; equal cells share one object. @param {number} width */
function penOf(width) {
  /** @type {Map<string, import('./game.js').Cell>} */
  const cells = new Map();
  return ({ cells: target }, x, y, tileId, count = 1) => {
    if (!cells.has(tileId)) cells.set(tileId, { tilesetId: TILESET_ID, tileId, count, duration: DEFAULT_DURATION });
    target[y * width + x] = cells.get(tileId);
  };
}

/**
 * A valley with a house, trees and a campfire. Door, cliff, pond and crevice are objects.
 * @param {(picture: Picture) => string} idOf id of a single tile
 * @param {Part[]} treeParts
 * @param {Part[]} cloudParts
 * @returns {import('./game.js').World}
 */
function createValley(idOf, treeParts, cloudParts) {
  const layer = layersOf(WIDTH * HEIGHT);
  const [ground, objects, tops, clouds] = [
    layer('boden', 'Boden'), layer('objekte', 'Objekte'), layer('wipfel', 'Wipfel'),
    layer('wolken', 'Wolken', { opacity: 50, driftX: 6 }),
  ];
  const blocked = new Uint8Array(WIDTH * HEIGHT);

  const put = penOf(WIDTH);
  const block = (x, y) => (blocked[y * WIDTH + x] = 1);

  const [north, south, west, east] = pathEdges;
  const groundAt = (x, y) => {
    if (y === 9) return [5, 6, 22, 23].includes(x) ? path : north;
    if (y === 10) return south;
    if (y >= 6 && y < 9 && (x === 5 || x === 6)) return x === 5 ? west : east;
    // The side path to the nook
    if (x >= 22 && x < 26 && y === 2) return north;
    if (x >= 22 && x < 26 && y === 3) return x === 22 ? west : x === 23 ? path : south;
    if (y > 3 && y < 9 && (x === 22 || x === 23)) return x === 22 ? west : east;
    return (x * 7 + y * 5) % 11 === 3 ? flowers : grass[(x * 3 + y * 7) % 3];
  };
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      put(ground, x, y, idOf(groundAt(x, y)));
    }
  }
  for (let x = 3; x < 9; x++) {
    for (let y = 2; y < 5; y++) put(tops, x, y, idOf(roof));
    if (x !== 5) put(objects, x, 5, idOf(stone)); // there the door stands
    block(x, 3);
    block(x, 4);
    if (x !== 5) block(x, 5);
  }
  put(objects, 11, 7, idOf(fire[0]), fire.length);
  block(11, 7);
  for (const [left, top] of TREES) {
    for (const { id, x, y } of treeParts) put(y === 3 ? objects : tops, left + x, top + y, id);
    block(left + 1, top + 3);
  }
  for (const [left, top] of CLOUDS) for (const { id, x, y } of cloudParts) put(clouds, left + x, top + y, id);

  return {
    id: WORLD_ID, name: 'Quellental', width: WIDTH, height: HEIGHT, cellWidth: SIZE, cellHeight: SIZE,
    layers: [ground, objects, tops, clouds], characterLayerId: objects.id, blocked, placed: placeAll(),
    origin: { x: 0, y: 0 }, songId: 'wiesenweg',
  };
}

/** The room behind the door of the valley. @param {(picture: Picture) => string} idOf id of a single tile @returns {import('./game.js').World} */
function createHouse(idOf) {
  const { width, height } = HOUSE;
  const layer = layersOf(width * height);
  const [ground, objects] = [layer('boden', 'Boden'), layer('objekte', 'Objekte')];
  const blocked = new Uint8Array(width * height);
  const put = penOf(width);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const isEdge = x === 0 || x === width - 1 || y === 0;
      const isWall = isEdge || y === 1 || (y === height - 1 && x !== EXIT.x);
      const isRug = (x === 4 || x === 5) && (y === 4 || y === 5);
      put(ground, x, y, isEdge ? 'mauer-dunkel' : isWall ? idOf(stone) : isRug ? 'teppich' : idOf(planks));
      if (isWall) blocked[y * width + x] = 1;
    }
  }
  for (const [x, y, tileId, count] of /** @type {[number, number, string, number][]} */ ([
    [8, 2, 'bett-oben', 1], [8, 3, 'bett-unten', 1], [2, 3, 'tisch', 1], [5, 2, idOf(fire[0]), fire.length],
  ])) {
    put(objects, x, y, tileId, count);
    blocked[y * width + x] = 1;
  }
  return {
    id: HOUSE_ID, name: 'Haus', width, height, cellWidth: SIZE, cellHeight: SIZE, layers: [ground, objects], characterLayerId: objects.id, blocked,
    placed: [
      place('fussmatte', 'Fußmatte 1', EXIT.x, EXIT.y, whenEntered(open('hinaus', WORLD_ID, 5, 6, 'down'))),
      // In a dark corner: whoever has the lantern can see it
      place('truhe', 'Truhe 2', 1, 6, whenTalkedTo(ifIs('hell', 'player', 'licht', true,
        [
          ifHas('falls', 'sprungstiefel', [say('leer', 'Die Truhe ist leer.')], [
            set('oeffnen', 'self', 'geoeffnet', true), set('bild', 'self', 'picture', showing('truhe-offen')),
            give('geben', 'give', 'sprungstiefel'), sound('fundstueck'), say('fund', 'Im Schein der Laterne findest du\nein Paar Sprungstiefel!'),
          ]),
        ],
        [say('dunkel', 'In dieser Ecke ist es viel zu dunkel.\nEine Laterne müsste man haben.')],
      ))),
    ],
    origin: { x: 0, y: 0 }, songId: 'abends-im-dorf',
  };
}

/** Places a figure at the bottom centre of a character tile, one row above the edge (decision 0054). @param {Picture} figure */
const standing = (figure) =>
  paint(SIZE, 2 * SIZE, (pen) =>
    pen.draw(figure, Math.ceil((SIZE - figure.width) / 2), 2 * SIZE - 1 - figure.height),
  );

// Objects

/** @param {string} tileId @returns {import('./game.js').Cell} */
const showing = (tileId) => ({ tilesetId: THINGS_ID, tileId, count: 1, duration: DEFAULT_DURATION });
/** Blocks; the ids are unique within an object. */
const set = (id, target, property, value) => ({ id, kind: /** @type {const} */ ('set'), target, property, mode: /** @type {const} */ ('to'), value });
/** @param {string} id @param {string} target @param {import('./game.js').Way} direction @param {number} count @param {number} duration @returns {import('./game.js').MoveBlock} */
const move = (id, target, direction, count, duration) => ({ id, kind: 'move', target, direction, count, duration, manner: 'walk' });
/** @param {string} id @param {number} count @param {number} duration @returns {import('./game.js').MoveBlock} */
const jump = (id, count, duration) => ({ id, kind: 'move', target: 'player', direction: 'ahead', count, duration, manner: 'jump' });
/** One of SOUNDS. @param {string} soundId @returns {import('./game.js').SoundBlock} */
const sound = (soundId) => ({ id: `klang-${soundId}`, kind: 'sound', soundId });
/** @param {string} id @returns {import('./game.js').AdmitBlock} */
const admit = (id) => ({ id, kind: 'admit' });
const wait = (id, duration) => ({ id, kind: /** @type {const} */ ('wait'), duration });
const say = (id, text) => ({ id, kind: /** @type {const} */ ('say'), text });
/** @param {string} id @param {string} text @param {[string, import('./game.js').Block[]][]} answers @returns {import('./game.js').AskBlock} */
const ask = (id, text, answers) => ({ id, kind: 'ask', text, answers: answers.map(([answer, blocks], index) => ({ id: `antwort-${index + 1}`, text: answer, blocks })) });
const ifIs = (id, target, property, value, then, otherwise) => ({
  id, kind: /** @type {const} */ ('if'), target, property, compare: /** @type {const} */ ('is'), value, then, else: otherwise,
});
/** @param {string} id @param {'give'|'take'} mode @param {string} itemId @returns {import('./game.js').GiveBlock} */
const give = (id, mode, itemId) => ({ id, kind: 'give', mode, itemId, count: 1 });
/** At least one is in the bag. @param {string} id @param {string} itemId @param {import('./game.js').Block[]} then @param {import('./game.js').Block[]} otherwise @returns {import('./game.js').IfBlock} */
const ifHas = (id, itemId, then, otherwise) => ({ id, kind: 'if', target: 'player', property: itemProperty(itemId), compare: 'atLeast', value: 1, then, else: otherwise });
/** @param {string} id @param {string} worldId @param {number} x @param {number} y @param {Direction} direction @returns {import('./game.js').GotoBlock} */
const open = (id, worldId, x, y, direction) => ({ id, kind: 'goto', worldId, x, y, direction });
/** @param {import('./game.js').Block[]} blocks @returns {import('./game.js').Rule[]} */
const whenTalkedTo = (...blocks) => [{ id: 'wenn', trigger: { kind: 'talk' }, blocks }];
/** @param {import('./game.js').Block[]} blocks @returns {import('./game.js').Rule[]} */
const again = (...blocks) => [{ id: 'immer', trigger: { kind: 'repeat' }, blocks }];
/** @param {import('./game.js').Block[]} blocks @returns {import('./game.js').Rule[]} */
const whenEntered = (...blocks) => [{ id: 'betreten', trigger: { kind: 'enter' }, blocks }];

/** @param {import('./game.js').Block[]} blocks @returns {import('./game.js').Rule[]} */
const whenBumped = (...blocks) => [{ id: 'anstossen', trigger: { kind: 'bump' }, blocks }];
/** @param {import('./game.js').Block[]} blocks @returns {import('./game.js').Rule[]} */
const whenLeft = (...blocks) => [{ id: 'verlassen', trigger: { kind: 'leave' }, blocks }];

/** The picture of a door follows its property. @returns {import('./game.js').Rule[]} */
const doorRules = () => [{
  id: 'wenn', trigger: { kind: 'change', propertyId: 'offen' },
  blocks: [ifIs('falls', 'self', 'offen', true,
    [sound('tuer'), set('bild-offen', 'self', 'picture', showing('tuer-offen')), set('frei', 'self', 'walkable', true)],
    [set('bild-zu', 'self', 'picture', showing('tuer-zu')), set('versperrt', 'self', 'walkable', false)],
  )],
}];

/** Lantern, fins and boots grant something, the key is used up. @returns {import('./game.js').Item[]} */
const createItems = () => [
  { id: 'laterne', name: 'Laterne', picture: showing('laterne'), text: 'Laterne: Damit siehst du auch\nin dunklen Ecken etwas.', initial: 0, grants: ['licht'] },
  { id: 'schluessel', name: 'Schlüssel', picture: showing('schluessel'), text: 'Schlüssel: Er passt zur Tür\ndes Hauses.', initial: 0, grants: [] },
  { id: 'flossen', name: 'Flossen', picture: showing('flossen'), text: 'Flossen: Damit kannst du\ndurch tiefes Wasser schwimmen.', initial: 0, grants: ['schwimmen'] },
  { id: 'sprungstiefel', name: 'Sprungstiefel', picture: showing('sprungstiefel'), text: 'Sprungstiefel: Lauf auf einen Graben zu,\ndann springst du darüber.', initial: 0, grants: ['springen'] },
  { id: 'apfel', name: 'Apfel', picture: showing('apfel'), text: 'Apfel: Rot und knackig.', initial: 0, grants: [] },
];

/** The templates know only themselves and the player (decision 0058). @param {import('./game.js').Cell} waves @returns {import('./game.js').Thing[]} */
const createThings = (waves) => [
  {
    id: 'tuer', name: 'Tür', picture: showing('tuer-zu'), isWalkable: false, properties: [{ id: 'offen', name: 'offen', initial: false }],
    rules: doorRules(),
  },
  {
    id: 'knopf', name: 'Knopf', picture: showing('knopf-aus'), isWalkable: false,
    properties: [{ id: 'gedrueckt', name: 'gedrückt', initial: false }],
    rules: whenTalkedTo(set('druecken', 'self', 'gedrueckt', true), sound('knopf'), set('bild', 'self', 'picture', showing('knopf-an'))),
  },
  {
    id: 'hebel', name: 'Hebel', picture: showing('hebel-aus'), isWalkable: false, properties: [],
    rules: whenTalkedTo(sound('knopf'), set('bild', 'self', 'picture', showing('hebel-an'))),
  },
  {
    id: 'schild', name: 'Schild', picture: showing('schild'), isWalkable: false, properties: [],
    rules: whenTalkedTo(say('text', 'Hier steht noch nichts.')),
  },
  {
    id: 'truhe', name: 'Truhe', picture: showing('truhe-zu'), isWalkable: false,
    properties: [{ id: 'geoeffnet', name: 'geöffnet', initial: false }],
    rules: whenTalkedTo(ifIs('falls', 'self', 'geoeffnet', true,
      [say('leer', 'Die Truhe ist leer.')],
      [
        set('oeffnen', 'self', 'geoeffnet', true), set('bild', 'self', 'picture', showing('truhe-offen')),
        say('fund', 'Darin liegt nur ein alter Stiefel.'),
      ],
    )),
  },
  {
    id: 'klippe', name: 'Klippe', picture: showing('klippe'), isWalkable: true, properties: [],
    rules: [{
      id: 'wenn', trigger: { kind: 'enter' },
      blocks: [move('springen', 'player', 'down', 1, 250)],
    }],
  },
  { id: 'fussmatte', name: 'Fußmatte', picture: showing('fussmatte'), isWalkable: true, properties: [], rules: [] },
  {
    id: 'wasser', name: 'Wasser', picture: waves, isWalkable: false, properties: [],
    rules: [
      ...whenBumped(ifIs('falls', 'player', 'schwimmen', true, [admit('hinein')], [say('tief', 'Das Wasser ist zu tief.')])),
      ...whenEntered(set('schwimmen', 'player', 'look', 'schwimmen')), ...whenLeft(set('gehen', 'player', 'look', 'gehen')),
    ],
  },
  {
    id: 'graben', name: 'Graben', picture: showing('graben'), isWalkable: false, properties: [],
    rules: whenBumped(ifIs('falls', 'player', 'springen', true, [sound('sprung'), jump('darueber', 2, 400)], [say('breit', 'Der Graben ist zu breit.')])),
  },
];

/** The hero, who remembers the story, and three who show what can be built: a path with a dialogue, wandering and following. @returns {import('./game.js').Actor[]} */
function createActors() {
  /** @returns {import('./game.js').Actor} */
  const actor = (id, name, directions, rules = [], properties = [], looks = []) => ({ id, name, looks: [walkingLook(directions), ...looks], facing: 'down', isVisible: true, properties, rules });
  return [
    actor('held', 'Held', inAll(walking), [], [
      { id: 'hilft', name: 'hilft', initial: false }, { id: 'truhe', name: 'Truhe gefunden', initial: false }, { id: 'licht', name: 'hat Licht', initial: false },
      { id: 'schwimmen', name: 'kann schwimmen', initial: false }, { id: 'springen', name: 'kann springen', initial: false },
    ], [{ id: 'schwimmen', name: 'Schwimmen', stepTime: 400, movesStanding: false, directions: inAll(swimming) }]),
    actor('dorfaelteste', 'Dorfälteste', { ...walkingAs('aelteste'), down: lookAt(ELDER_TILE, 1) }, [
      ...again(move('hin', 'self', 'right', 4, 1600), wait('pause', 1000), move('zurueck', 'self', 'left', 4, 1600), wait('rast', 1000)),
      ...whenTalkedTo(ifIs('gefunden', 'player', 'truhe', true, [say('dank', 'Dorfälteste: Du hast meine Truhe gefunden! Hab vielen Dank.')], [
        ifIs('hilft', 'player', 'hilft', true, [say('schon', 'Dorfälteste: Hast du die Truhe schon gefunden?')], [
          say('frueher', 'Dorfälteste: Früher stand meine Truhe gleich hier\nneben dem Haus. Eines Nachts war sie weg,'),
          say('weg', 'und seitdem habe ich sie nicht mehr gesehen.'),
          ask('bitte', 'Dorfälteste: Hilfst du mir, sie zu finden?', [
            ['Ja, gern', [set('helfen', 'player', 'hilft', true), say('hinweis', 'Dorfälteste: Danke!\nSie steht irgendwo an der Klippe.')]], ['Nein', []],
          ]),
        ]),
      ])),
    ]),
    actor('fischer', 'Fischer', walkingAs('fischer'), [
      ...again(move('streifen', 'self', 'random', 1, 400), wait('pause', 1500)), ...whenTalkedTo(ifHas('falls', 'laterne', [say('text', 'Fischer: Heute beißt nichts an.')], [
        say('geschenk', 'Fischer: Heute beißt nichts an, ich gehe bald heim.\nNimm meine Laterne, ich brauche sie nicht mehr.'), give('geben', 'give', 'laterne'),
      ])),
    ]),
    actor('kind', 'Kind', walkingAs('kind'), [
      ...again(ifIs('falls', 'self', 'folgt', true, [move('folgen', 'self', 'toPlayer', 1, 300)], [])),
      ...whenTalkedTo(ifIs('gefragt', 'self', 'folgt', true,
        [set('bleiben', 'self', 'folgt', false), say('halt', 'Kind: Gut, ich warte hier.')],
        [set('mitgehen', 'self', 'folgt', true), say('los', 'Kind: Au ja, ich komme mit!')],
      )),
    ], [{ id: 'folgt', name: 'folgt', initial: false }]),
  ];
}

/** @param {string} actorId @param {string} name @param {number} x @param {number} y @returns {import('./game.js').Placed} */
const settle = (actorId, name, x, y) => ({ id: `${actorId}-1`, thingId: actorId, name, x, y, values: {}, rules: null });

/** @param {string} thingId @param {string} name ends with a number @param {number} x @param {number} y @param {import('./game.js').Rule[]|null} [rules] @returns {import('./game.js').Placed} */
const place = (thingId, name, x, y, rules = null) => ({ id: `${thingId}-${name.split(' ')[1]}`, thingId, name, x, y, values: {}, rules });

/** @param {string} itemId @param {string} text @returns {import('./game.js').Rule[]} */
const chestWith = (itemId, text) => whenTalkedTo(ifIs('falls', 'self', 'geoeffnet', true, [say('leer', 'Die Truhe ist leer.')], [
  set('oeffnen', 'self', 'geoeffnet', true), set('bild', 'self', 'picture', showing('truhe-offen')), give('geben', 'give', itemId), sound('fundstueck'), say('fund', text),
]));

/** The door leads into the house. The key opens it, or the lever, which the button frees; so saves from before there was a key have no dead end. The key lies in the chest, which belongs to the elder. The characters are on their way. @returns {import('./game.js').Placed[]} */
function placeAll() {
  return [
    place('tuer', 'Tür 1', 5, 5, [...whenEntered(open('hinein', HOUSE_ID, 4, 6, 'up')), ...doorRules(), {
      id: 'aufschliessen', trigger: { kind: 'talk' },
      blocks: [ifIs('zu', 'self', 'offen', false, [ifHas('hat', 'schluessel',
        [give('verbrauchen', 'take', 'schluessel'), set('oeffnen', 'self', 'offen', true)],
        [sound('fehler'), say('verschlossen', 'Abgeschlossen.\nIrgendwo muss ein Schlüssel sein.')],
      )], [])],
    }]),
    place('knopf', 'Knopf 1', 9, 7, whenTalkedTo(
      set('druecken', 'self', 'gedrueckt', true), sound('knopf'), set('bild', 'self', 'picture', showing('knopf-an')),
      say('text', 'Klick! Jetzt lässt sich der Hebel bewegen.'),
    )),
    place('hebel', 'Hebel 1', 13, 7, whenTalkedTo(ifIs('falls', 'knopf-1', 'gedrueckt', true,
      [sound('knopf'), set('bild', 'self', 'picture', showing('hebel-an')), set('oeffnen', 'tuer-1', 'offen', true)],
      [sound('fehler'), say('text', 'Der Hebel klemmt noch.')],
    ))),
    place('schild', 'Schild 1', 8, 11, whenTalkedTo(say('text', 'Vorsicht, Klippe!\nHinunter geht es schnell, hinauf nur außen herum.'))),
    place('truhe', 'Truhe 1', 14, 11, whenTalkedTo(ifIs('falls', 'player', 'truhe', true, [say('leer', 'Die Truhe ist leer.')], [
      ifIs('hilft', 'player', 'hilft', true,
        [
          set('oeffnen', 'self', 'geoeffnet', true), set('bild', 'self', 'picture', showing('truhe-offen')), set('gefunden', 'player', 'truhe', true),
          give('schluessel', 'give', 'schluessel'), sound('fundstueck'),
          say('fund', 'Das muss die Truhe der Dorfältesten sein!\nDarin liegen ein alter Stiefel und ein Schlüssel.'),
        ],
        [say('fremd', 'Eine fremde Truhe. Wem sie wohl gehört?')],
      ),
    ]))),
    ...Array.from({ length: 14 }, (_, x) => place('klippe', `Klippe ${x + 1}`, x, 12)),
    ...Array.from({ length: 3 }, (_, x) => place('klippe', `Klippe ${x + 15}`, NOOK.left + 1 + x, NOOK.bottom)),
    ...Array.from({ length: NOOK.bottom + 1 }, (_, y) => place('graben', `Graben ${y + 1}`, NOOK.left, y)),
    ...Array.from({ length: POND.width * POND.height }, (_, at) => [POND.left + (at % POND.width), POND.top + Math.floor(at / POND.width)])
      .filter(([x, y]) => x !== ISLAND.x || y !== ISLAND.y).map(([x, y], at) => place('wasser', `Wasser ${at + 1}`, x, y)),
    place('truhe', 'Truhe 3', 26, 2, chestWith('flossen', 'Du hast Flossen gefunden!\nDamit geht es ins tiefe Wasser.')),
    place('truhe', 'Truhe 4', ISLAND.x, ISLAND.y, chestWith('apfel', 'Ein Apfel, mitten im Teich!')),
    settle('dorfaelteste', 'Dorfälteste', 9, 9), settle('fischer', 'Fischer', 17, 8), settle('kind', 'Kind', 3, 9),
  ];
}

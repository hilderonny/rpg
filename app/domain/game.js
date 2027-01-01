// The game and its parts. Ids and time are always passed in, never read here.
// Types and rules: docs/architecture/data-model.md
import { createDesign } from './design.js';
import { DEFAULT_PALETTE } from './palette.js';

/** @typedef {{ id: string, pixels: Uint8Array }} Tile  width*height bytes, each a palette slot 0..63 */
/** @typedef {'world'|'character'} TilesetUsage */
/** @typedef {{ id: string, name: string, usage: TilesetUsage, tileWidth: number, tileHeight: number, tiles: Tile[] }} Tileset */
/** @typedef {{ tilesetId: string, tileId: string, count: number, duration: number }} Cell  count 1..16, duration 50..5000 ms */
/** @typedef {{ id: string, name: string, opacity: number, driftX: number, driftY: number, cells: (Cell|null)[] }} Layer  opacity 0..100, drift -200..200 pixels per second, cells row by row */
/** @typedef {{ id: string, name: string, width: number, height: number, cellWidth: number, cellHeight: number, layers: Layer[], characterLayerId: string, blocked: Uint8Array, placed: Placed[], origin: { x: number, y: number }, songId: string|null }} World  songId: music, null = none; origin: the cell that was the upper left one when the world was created, maybe outside now; layers bottom first; blocked: 1 = blocked, 0 = walkable; placed: at most one per cell */
/** facing: where the player looks at the beginning. @typedef {{ worldId: string, x: number, y: number, facing: Direction }} Start */
/** @typedef {'up'|'right'|'down'|'left'} Direction */
/** stepTime: milliseconds per cell when the player steers, 50 to 2000. movesStanding: the animation also runs while the character stands. directions: tiles of character tilesets. @typedef {{ id: string, name: string, stepTime: number, movesStanding: boolean, directions: Record<Direction, Cell|null> }} Look  decisions 0052, 0081 */
/** @typedef {{ id: string, name: string, looks: Look[], facing: Direction, isVisible: boolean, properties: Property[], rules: Rule[] }} Actor  a character, as a template (decisions 0020, 0067); looks: at least one, the first counts at the beginning, as do facing and isVisible */
/** @typedef {{ id: string, name: string, initial: boolean|number }} Property  the type of initial is the type of the property */
/** repeat: again and again. bump: only of objects, the player tries to step onto one that is not walkable. @typedef {{ kind: 'talk'|'bump'|'enter'|'leave'|'repeat' } | { kind: 'change', propertyId: string|null }} Trigger */
/** @typedef {{ id: string, trigger: Trigger, blocks: Block[] }} Rule */
/**
 * target: 'self', 'player', id of a placed object or character of the same world, only for 'set' also allOf(template) in logic.js, null = not
 * chosen yet. property: only for 'if' and the player also itemProperty(id) in logic.js; 'picture', 'walkable' of objects, 'facing', 'look', 'visible' (not of the player) of characters, id of a property, null =
 * not chosen yet. value: Cell|null for a picture, id of a look or null (then the block is skipped), Direction for 'facing', for 'set' of others than the player also 'toPlayer', null without a property, else boolean or number.
 * @typedef {{ id: string, kind: 'if', target: string|null, property: string|null, compare: 'is'|'atLeast'|'atMost', value: any, then: Block[], else: Block[] }} IfBlock
 */
/** @typedef {{ id: string, kind: 'set', target: string|null, property: string|null, mode: 'to'|'by', value: any }} SetBlock */
/** text: at most two lines, divided by '\n'. @typedef {{ id: string, kind: 'say', text: string }} SayBlock */
/** What the player can choose, with what happens then. @typedef {{ id: string, text: string, blocks: Block[] }} Answer  id: unique within its block */
/** @typedef {{ id: string, kind: 'ask', text: string, answers: Answer[] }} AskBlock  text: as in SayBlock; one to four answers; those without a text are not shown */
/** toPlayer: only for others than the player. ahead: where the player or the character looks; an object goes where the player looks. @typedef {Direction|'random'|'toPlayer'|'ahead'} Way */
/** jump: over everything between, only the last cell must be free. @typedef {'walk'|'jump'} Manner */
/** @typedef {{ id: string, kind: 'move', target: string|null, direction: Way, count: number, duration: number, manner: Manner }} MoveBlock  count: cells, duration: milliseconds for all of them */
/** Lets the player step onto this object; counts only in a rule with "bump". @typedef {{ id: string, kind: 'admit' }} AdmitBlock */
/** @typedef {{ id: string, kind: 'wait', duration: number }} WaitBlock  milliseconds */
/**
 * Opens a world with the player at a place. worldId: null = no goal yet, then x and y are 0. x, y: counted from World.origin of that
 * world, see cellOfGoal in logic.js. direction: where the player looks.
 * @typedef {{ id: string, kind: 'goto', worldId: string|null, x: number, y: number, direction: Direction }} GotoBlock
 */
/** Puts items into the bag of the player or takes them away. itemId: null = not chosen yet. @typedef {{ id: string, kind: 'give', mode: 'give'|'take', itemId: string|null, count: number }} GiveBlock  count: 1 to 99 */
/** Nothing waits for its end. soundId: null = not chosen yet. @typedef {{ id: string, kind: 'sound', soundId: string|null }} SoundBlock */
/** Counts until the player leaves the world. songId: also NO_SONG in logic.js, null = not chosen yet. @typedef {{ id: string, kind: 'music', songId: string|null }} MusicBlock */
/** @typedef {IfBlock|SetBlock|GiveBlock|SayBlock|AskBlock|MoveBlock|AdmitBlock|WaitBlock|GotoBlock|SoundBlock|MusicBlock} Block */
/** @typedef {{ id: string, name: string, picture: Cell|null, isWalkable: boolean, properties: Property[], rules: Rule[] }} Thing  an object, as a template (decision 0020) */
/** @typedef {Thing|Actor} Template  their ids are unique together */
/** Of a property; a look is its id. @typedef {boolean|number|string} Value */
/** @typedef {{ id: string, thingId: string, name: string, x: number, y: number, values: Record<string, Value>, rules: Rule[]|null }} Placed  an object or a character in a world, thingId: its template; values: only the overridden ones; rules: null = those of the template */
/** picture: tile of a world tileset. text: as in SayBlock. initial: number at the beginning. grants: ids of yes/no properties of the player character. @typedef {{ id: string, name: string, picture: Cell|null, text: string, initial: number, grants: string[] }} Item */
/**
 * A recipe, limits in sound.js. pitch: as in MIDI, 69 = 440 Hz. length: milliseconds. slide: semitones up or down within each step. noise, volume: percent. steps: semitones above the
 * pitch, one after the other, the first 0. duty: 25 or 50, how sharp the tone is.
 * @typedef {{ id: string, name: string, pitch: number, length: number, slide: number, noise: number, volume: number, steps: number[], duty: number }} Sound
 */
/** midi: the file as it was imported. volume: percent. range: the part that is played, null = all. @typedef {{ id: string, name: string, volume: number, midi: Uint8Array, range: SongRange|null }} Song */
/** Milliseconds. @typedef {{ from: number, to: number }} SongRange */
/** Of a world tileset with tiles of 16 x 16. @typedef {{ tilesetId: string, tileId: string }} FrameTile */
/** Directions of the cross, button A, button of the bag. @typedef {Direction|'a'|'bag'} ButtonName */
/** Of the dialogues and the buttons on the screen. frame: nine fields, row by row, all null = standard frame. Colours: slot of the palette, null = standard. buttons: null = standard look. @typedef {{ frame: (FrameTile|null)[], textSlot: number|null, markSlot: number|null, font: 'round'|'pixel', buttons: Record<ButtonName, FrameTile|null> }} Design */
/** @typedef {{ id: string, name: string, palette: string[], tilesets: Tileset[], worlds: World[], start: Start|null, actors: Actor[], playerId: string|null, things: Thing[], items: Item[], sounds: Sound[], songs: Song[], design: Design }} Game  palette: 64 x '#rrggbbaa'; playerId: null exactly without actors */
/** What differs from the beginning; x and y only together, motion only with them. @typedef {Partial<Omit<import('./play.js').ThingState, 'walked'>>} SavedThing */
/**
 * party: one member; without actors it has no actorId, or is missing if the bag is as at the beginning. values: those of its properties that differ from the template; look: id, only if it is not the first one; items: numbers that differ from the beginning. x, y, facing, motion: of the player. All places count from World.origin, so that a world
 * can grow to the left. worlds: changed objects by world and placed id.
 * song: as Play.song.
 * runs: rules at work, never waiting for a text; one whose text was open comes first and begins with it.
 * @typedef {{ id: string, gameId: string, savedAt: number, party: { actorId: string|null, values: Record<string, boolean|number>, items: Record<string, number>, look?: string }[], worldId: string, x: number, y: number, facing: Direction,
 *   motion: import('./movement.js').Motion|null, worlds: Record<string, Record<string, SavedThing>>, runs: import('./play.js').Run[], song: string|null, mark: 'own'|'auto'|null }} Save  mark: null for the progress that goes on by itself, else a bookmark of the user or an automatic one (decision 0101)
 */
/** @typedef {{ game: Game, saves: Save[] }} GameWithSaves  what a file contains */
/** @typedef {() => string} NewId */

/** @param {Template} template @returns {template is Actor} */
export const isActor = (template) => 'looks' in template;

/** @type {readonly Direction[]} */
export const DIRECTIONS = Object.freeze(['up', 'right', 'down', 'left']);
export const USAGES = Object.freeze(['world', 'character']);
export const MIN_TILE_SIZE = 8;
export const MAX_TILE_SIZE = 64;
/** Cells per side of a world. */
export const MAX_WORLD_SIZE = 2000;
/** How far the origin of a world can be away, or a place in a save from it. */
export const MAX_DISTANCE = 1_000_000;
/** Tiles of an animation. */
export const MAX_COUNT = 16;
export const MIN_DURATION = 50;
export const MAX_DURATION = 5000;
/** Milliseconds per tile of an animation (decision 0031). */
export const DEFAULT_DURATION = 250;
/** The same for the looks of characters: two tiles per step. */
export const DEFAULT_LOOK_DURATION = 125;
/** Milliseconds of a step, for a new look and its limits. */
export const DEFAULT_STEP_TIME = 250;
export const MIN_STEP_TIME = 50;
export const MAX_STEP_TIME = 2000;
export const MAX_DRIFT = 200;
export const MAX_NAME_LENGTH = 60;

/**
 * @param {string} name
 * @param {NewId} newId
 * @returns {Game}
 */
export function createGame(name, newId) {
  return {
    id: newId(), name: cleanName(name), palette: [...DEFAULT_PALETTE], tilesets: [], worlds: [], start: null, actors: [],
    playerId: null, things: [], items: [], sounds: [], songs: [], design: createDesign(),
  };
}

/**
 * @param {Game} game
 * @param {string} name
 * @returns {Game}
 */
export const renameGame = (game, name) => ({ ...game, name: cleanName(name) });

/**
 * A copy with new ids for the game and its saves; ids inside the game stay.
 * @param {GameWithSaves} content
 * @param {NewId} newId
 * @returns {GameWithSaves}
 */
export function copyGame({ game, saves }, newId) {
  const id = newId();
  return {
    game: { ...structuredClone(game), id, name: copyName(game.name) },
    saves: saves.map((save) => ({ ...structuredClone(save), id: newId(), gameId: id })),
  };
}

/** @param {string} name */
export function copyName(name) {
  const suffix = ' (Kopie)';
  return cleanName(name).slice(0, MAX_NAME_LENGTH - suffix.length).trimEnd() + suffix;
}

/** @param {string} name */
export const cleanName = (name) => name.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH).trimEnd();

# M4a: Objects and logic

## 0. Read first
1. `docs/status.md`, `docs/decisions/README.md`; open 0013, 0020, 0048, 0056, 0057, 0058.
2. `docs/architecture/`: `overview.md`, `data-model.md`, `world-editor.md`, `actor-editor.md`, `game-view.md`.
3. `plans/M4-mockups/`: all images except the save parts of `spiel.png`; `objects.js` holds the art.
4. Affected files: `app/domain/{game,file,world,tileset,movement,example}.js`, `app/storage/db.js`, `app/ui/{game-page,game-view,game-scene,world-state,world-editor,world-map,world-canvas,world-dialogs,editor}.js`.
5. Baseline: working tree clean, `npm run check` green.

## 1. Decisions (binding)
| Topic | Decision |
|---|---|
| Look | The mockups are binding: `tuer`, `klippe`, `bild`, `setzen`, `welt`, `ziel`, `falls`, `bewegen`, `spiel` |
| Blocks | Five blocks, dragged and nested; the target is clicked in the world (0056) |
| Properties | Picture, "begehbar", own ones as yes/no or number (0057) |
| Template | Own logic replaces that of the template as a whole (0058) |
| Movement | Number of cells and total duration in milliseconds; the next block waits for the end; an obstacle ends the movement early |
| Walking | The player walks 250 ms per cell as before, not adjustable |
| Order | M4a without a save; saves come with M4b |
| Ready for portals | M5 adds a sixth block "open world, cell, facing" without a rebuild, see "Extension" |
| Not in M4a | Portals, dialogues with choices, items, timers, running rules in other worlds, targets in other worlds, loose blocks, copying blocks |

## 2. Target state

### Data (`game.js`)
```js
/** @typedef {{ id: string, name: string, initial: boolean|number }} Property  the type of initial is the type of the property */
/** @typedef {{ kind: 'talk'|'enter'|'leave' } | { kind: 'change', propertyId: string|null }} Trigger */
/** @typedef {{ id: string, trigger: Trigger, blocks: Block[] }} Rule */
/** Target: 'self', 'player', id of a placed object of the same world, null = not chosen yet.
 *  property: 'picture', 'walkable', id of a property, null = not chosen yet. value: Cell|null for a picture, else boolean or number */
/** @typedef {{ id: string, kind: 'if', target: string|null, property: string|null, compare: 'is'|'atLeast'|'atMost', value: any, then: Block[], else: Block[] }} IfBlock */
/** @typedef {{ id: string, kind: 'set', target: string|null, property: string|null, mode: 'to'|'by', value: any }} SetBlock */
/** @typedef {{ id: string, kind: 'say', text: string }} SayBlock */
/** @typedef {{ id: string, kind: 'move', target: string|null, direction: Direction, count: number, duration: number }} MoveBlock */
/** @typedef {{ id: string, name: string, picture: Cell|null, isWalkable: boolean, properties: Property[], rules: Rule[] }} Thing */
/** @typedef {{ id: string, thingId: string, name: string, x: number, y: number, values: Record<string, boolean|number>, rules: Rule[]|null }} Placed */
// Game gets: things: Thing[]. World gets: placed: Placed[], at most one per cell.
```
- `Thing`, because `Object` is taken by JavaScript and items come with M7.
- `values` holds only overridden properties. `rules: null` means: those of the template.
- `picture` shows a tile of a tileset for worlds of any tile size. It lies on the cell like a character (`placeOnCell`), so a tall door is possible.
- Limits: move 1 to 200 cells, duration 50 to 600,000 ms, text 200 characters, numbers whole from -999,999 to 999,999, nesting 8 deep, 200 blocks per object.
- File and database version 4, migration `addThings`: `things: []`, every world `placed: []`. The untouched example is replaced as before.
- Reading checks: unique ids, one object per cell, known things, properties, tiles and targets, matching types of values, template rules only with 'self', 'player' or null, 'player' only in "move".

### Editing rules (`app/domain/thing.js` and `app/domain/logic.js`, new, pure)
- `thing.js`: add, rename, duplicate, remove things; picture, "begehbar", properties; place, remove, rename placed ones; override values; own rules on and off.
- `logic.js` works on `Rule[]`: `insertBlock(rules, place, block)`, `moveBlock(rules, id, place)`, `removeBlock`, `changeBlock`, `addRule`, `moveRule`, `removeRule`, `copyRules(rules, newId)`. A place is `{ ruleId, parentId: string|null, branch: 'then'|'else'|null, index }`. A block cannot be moved into itself.
- Choosing a property sets a fitting value: the picture of the target, "ja", or 0. Another target keeps the property if it has it too, else both become empty.
- Copying the rules of the template into a placed object gives new ids to rules and blocks.
- Placed names count up per template: "Tür 1", "Tür 2".
- Removing a thing removes its placed ones. Removing a placed object, property or tile leaves blocks in place: target, property or picture becomes empty. The app asks first and says how many objects and blocks are concerned.
- `resizeWorld` moves placed objects along and drops those outside; `countLostCells` counts them. `duplicateWorld` keeps their ids.
- `removeTile`, `removeTileset` and `altersAnimation` also cover pictures of things and of blocks.

### Running (`app/domain/play.js`, new, pure)
```js
/** @typedef {{ x: number, y: number, picture: Cell|null, isWalkable: boolean, values: Record<string, boolean|number>, motion: Motion|null }} ThingState */
/** @typedef {{ direction: Direction, cellsLeft: number, progress: number, stepTime: number }} Motion  progress 0 to 1 within a cell */
/** @typedef {{ worldId: string, placedId: string, ruleId: string, waitsFor: 'text'|'motion'|null, rest: Block[] }} Run */
/** @typedef {{ worldId: string, mover: Mover, worlds: Record<string, Record<string, ThingState>>, runs: Run[], text: string|null }} Play  worlds: objects by world and placed id */
```
- `beginPlay(game, start)`, `advancePlay(game, play, wanted, seconds)`, `interact(game, play)`. Everything is plain data, so M4b can store it. Same ticks as `movement.js`; the result does not depend on the frame rate.
- `worlds` has all worlds from the beginning, also those not open, and a run names its world. Only the open world runs in M4a.
- A run works off `rest` from the front. "If" puts the blocks of the chosen branch in front of the rest. Several runs go on side by side. The same rule of the same object does not start again while it runs.
- Blocks with an empty target or property are skipped. A missing target counts as empty.
- `talk`: the player stands and presses A in front of a cell; the object there with such a rule answers. `enter`: a step or forced movement of the player ended on the cell. `leave`: it ended elsewhere. First leave, then enter. Objects that move trigger neither.
- `change`: fires only if the value really differs.
- At the beginning, for every placed object with an overridden value, its "change" rule runs once before the first picture; only "if" and "set" count there. So a door with "offen: ja" stands open.
- At most 1,000 blocks per tick; the rest follows in the next one. Endless chains therefore never freeze the app.
- A text pauses everything else until A, a tap or a click. During a forced movement of the player input is ignored; the direction held then goes on.
- A cell is free if it lies in the world, is not blocked and holds no object that is not walkable. Moving objects occupy the cell they leave and the one they enter, and also stop before the player. If "begehbar" becomes "nein" under the player, the player may still leave.
- A second movement of the same target waits for the first. `stepTime = duration / count`.
- A forced player faces the direction and shows the walking animation.

### Extension
The kinds of blocks live in one table per concern, keyed by `kind`: default and limits in `logic.js`, reading in `file.js`, running in `play.js`, slots in `logic-block.js`. No other place asks for a kind; only "if" has branches, and walks through all blocks go through one function. The portal block of M5 (`{ kind: 'goto', worldId, x, y, facing }`) then is one entry each, plus choosing a cell in another world, which reuses the target choice of `world-map.js`.

### Drawing
- Objects are drawn on the layer of the characters: first by row, then the player in front of those in the same or a higher row. Objects with animation run in the common beat, as cells do.
- The covers of the cards show the objects as they stand at the beginning.

### Editor "Objekte" (between "Welten" and "Figuren")
- Left the list with menu "Umbenennen", "Duplizieren", "Löschen"; middle the logic; below only the blocks; right picture, animation, "begehbar", own properties. "Neues Objekt" asks for the name only. "+ Eigenschaft" asks for the name and "Ja/Nein" or "Zahl".
- "Bild wählen" and the picture slot of a block open the same dialog with the tilesets for worlds and "Leer".
- No objects yet: invitation with "Neues Objekt". No tileset for worlds: as in the world editor.

### World editor, view "Objekte" (third button beside "Tiles" and "Begehbarkeit")
- Below two tabs: "Objekte" (first "Entfernen", then all things) and "Blöcke". A click on a free cell places the chosen one, dragging places a row. A click on a placed object chooses it. Dragging a placed object moves it. "Entfernen" removes what is clicked.
- Placing opens the tab "Objekte" again only by hand; choosing a placed object changes nothing in the tabs.
- Right the chosen one: name, values, logic, note, "Zurück zur Vorlage" (asks first). The first edit of the logic makes the copy; until then the note reads "Logik der Vorlage".
- The target slot of a block starts choosing: world darkened, names shown, "Dieses" and "Spielfigur" (only for "Bewege") as buttons in the hint, Esc cancels. In the editor "Objekte" the slot is a menu with these two.
- Objects are also visible, but not selectable, in the other two views.

### Blocks (`app/ui/logic-editor.js`, `logic-block.js`, shared by both editors)
- Pointer events instead of HTML drag and drop, so that it works with touch too. Dragging starts after 4 pixels. The held block follows the pointer, a yellow bar marks the place. Dropped on the supply: removed. Dropped elsewhere: back to where it was. Scrolls at the edges.
- A click on a block of the supply appends it to the last rule, "Wenn" makes a new one. Without a rule, any other block brings a "Wenn angesprochen" along.
- Keyboard: blocks can be focused, Delete removes, Alt and arrow up or down moves.
- For numbers the words "auf" and "ist" become menus: "auf / um" and "ist / mindestens / höchstens".
- An empty slot is marked, and the tab of the editor shows nothing special: incomplete logic can be stored and is skipped.

### Playing (`game-view.js`)
- Touch: button "A" at the lower right as in `spiel.png`. Keys: space and Enter. A held key counts once.
- Text box at the lower edge, over the whole width up to 640 px; it hides cross and button. Closing needs a new press.
- "Von vorn" of the test run begins with `beginPlay` again.

## 3. Steps
1. `domain/logic.js`, `domain/thing.js` with tests.
2. `domain/play.js` with tests; `movement.js` gets the test for a free cell passed in.
3. File and database version 4.
4. Art and example: tileset "Gegenstände" from `objects.js`; things "Tür", "Knopf", "Hebel", "Schild", "Truhe", "Klippe" with the logic of the mockups. In the world: the button is pressed first, then the lever opens the door; sign and chest show a text; the cliff cells become free and carry cliffs.
5. Game view: objects, text box, A.
6. Editor "Objekte" with the logic editor, then the view in the world editor.
7. Questions before deleting in all editors. `npm run precache`.
8. Try it as a hurried user: drag with a second finger or Esc, drop outside the window, delete the target of a block, the template of a running rule or a used property, press A during a movement, walk and press A at once, close a door on the player, push an object against the player, two objects into the same cell, two rules that trigger each other, save and test with incomplete blocks, a second window.
9. Review with a subagent (0007).

## 4. Tests
- `logic`: insert, move, remove on all levels; not into itself; copy has new ids.
- `thing`: names count up; removing leaves empty slots; values fall back to the template; resizing moves and drops.
- `play`: button opens the door through "offen"; "if" takes the right branch, also nested; numbers "um", "mindestens"; order of leave and enter; cliff from above and below; movement over 3 cells in 6000 ms, the same for every frame length; obstacle ends it; text pauses; the same rule does not start twice; endless chain ends each tick; overridden value at the beginning; empty and missing targets.
- `file`: round trip, versions 1 to 3 become 4, one `breakages` entry per check above.
- `example`: every reference exists; playing it through by code opens the door.

## 5. Docs
- `docs/architecture/`: new `objects.md` (editing, blocks, running) with index line; `data-model.md`, `world-editor.md`, `game-view.md`. `docs/glossary.md`: Objekt, Eigenschaft, Logik, Block, Auslöser. `README.md`, `docs/status.md`.

## 6. Acceptance
- [x] `npm run check` green
- [x] Checked in the running app at 1440x900 and 1100 px width, matches the mockups; playing at 390x844 and 844x390
- [x] A stored game of version 3, changed by the user, opens unchanged
- [x] New object, own property, own logic with a clicked target, test, save, export, import, play on the phone size
- [x] Docs and `docs/status.md` updated in the same commit

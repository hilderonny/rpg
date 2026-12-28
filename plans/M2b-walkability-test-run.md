# M2b: Walkability, start point, test run

## 0. Read first
1. `docs/status.md`, `docs/decisions/README.md`; open 0012, 0013, 0026, 0044, 0045, 0046.
2. `docs/architecture/overview.md`, `data-model.md`, `world-editor.md` (written in M2a).
3. `plans/M2-mockups/`: `begehbarkeit.png`, `welt.png`, `testlauf.png`, `handy.png`.
4. Baseline: M2a done, working tree clean, `npm run check` green.

## 1. Decisions (binding)
| Topic | Decision |
|---|---|
| Look | The mockups are binding |
| Walkability | Free, blocked, or free with closed sides for leaving. No setting for entering (0045) |
| Movement | Field by field (0013), on the character layer only (0044) |
| Figure | Placeholder: the hero of `app/art/characters.js`. Real characters come with M3 |
| Test run | Uses the working copy, also unsaved, and changes nothing in it |
| Phone | "Spielen" on the card of a game. "Exportieren" moves into "Mehr" |
| Not in M2b | Kind of ground such as water (M3), button "A" (M4), saves (M4), portals (M5) |

## 2. Target state

### Walkability view
- "Tiles" and "Begehbarkeit" switch what the tools paint. The view chooses the character layer, turns fading of the other layers on and hides the tile list; going back restores layer and fading. Choosing another layer leaves the view.
- Brushes: "Begehbar" (0), "Gesperrt" (1), "Nur in Richtungen verlassen" with a cross of four switches: gold = may leave; at least one is off. Only down is the first choice, for cliffs. All four on equals "Begehbar".
- Pen, fill, rectangle and picker work as for tiles, on `passage`.
- Overlay: blocked cells red with a cross; closed sides as a red bar at that edge; free cells without a mark. All cells are marked by symbol, not by colour alone.

### Start point
- "Fahne setzen": the next click in the world sets it, Esc cancels. Not on blocked cells. One flag per game; setting it elsewhere moves it. Drawn in the editor only.
- Without a flag the test run starts in the open world, the game in the first world, both in the free cell nearest to the middle.

### Rules (`app/domain/movement.js`)
```js
/** @typedef {'up'|'right'|'down'|'left'} Direction */
/** @typedef {{ x: number, y: number, facing: Direction, step: { x: number, y: number, progress: number }|null }} Mover */
canStep(world, x, y, direction)          // 0045
advance(world, mover, wanted, seconds)   // pure, fixed time steps of 1/60 s
```
- A step takes 250 ms. A held direction goes on without a pause; a new direction counts from the next cell on. If a step is not possible, the figure only turns. A short press moves one cell.
- Start on a cell blocked later: leaving it is possible.

### Playing (`app/ui/game-view.js`)
- Used by the test run (over the whole window, opened with "Testen") and by the address `#/spielen/<id>` (saved game).
- Order: layers up to the character layer, the figure (feet in the cell, may reach above it, facing left mirrored), the layers above. Animations and drift run; drifting layers repeat without an edge.
- Camera follows the figure smoothly and stops at the edges of the world; a smaller world is centred on the dark desk colour. Whole-number scale: `max(1, floor((floor(shortSide / 250) + 2) * 16 / cellHeight))`, so 3 on phones and 5 at 1440 × 900.
- Keyboard: arrows and WASD; Esc leaves the test run. Touch: cross of `handy.png`, sliding between directions without lifting, no scrolling, zooming or text selection; shown when the last input was touch. Safe areas respected, portrait and landscape.
- The loop pauses while the page is hidden and never jumps afterwards. Keys are released when the window loses focus.
- Head line of the test run: back to the editor (same place as before), name of the world, "Begehbarkeit zeigen", "Von vorn".
- Start screen: "Spielen" is gold and first; disabled with a hint if the game has no world. The picture of the card shows the surroundings of the start; without a world it stays the landscape.

## 3. Steps
1. `domain/movement.js` and changes of `passage` in `domain/world.js`. Tests first.
2. Walkability view, flag.
3. `ui/game-view.js`, camera and input, test run.
4. Address for playing, card, phone. `npm run precache`.
5. Try it as a hurried user: hold two keys, change windows while walking, rotate the phone, resize to a tiny window, leave during a step, world of 1 × 1.

## 4. Tests
- `movement`: borders, blocked, every closed side, cliff can be jumped down and not climbed, cell with all sides open equals free, held direction gives an even pace whatever the frame length, turning in front of a wall.
- `world`: painting `passage`, start only on free cells, nearest free cell to the middle.
- Camera and scale as pure functions: edges, small world, both formats.
- `example`: every cell of the path can be reached from the start; the cliff works one way.

## 5. Docs
- `docs/architecture/`: new `game-view.md`, `world-editor.md`, index. `README.md`: test run and playing on the phone. `docs/glossary.md`, `docs/status.md`.

## 6. Acceptance
- [ ] `npm run check` green
- [ ] Checked in the running app at 1440x900, 820x1180, 390x844 and 844x390, matches the mockups
- [ ] 60 frames per second in a world of 200 × 200 with five layers
- [ ] The way PC, export, import on a phone, "Spielen" works, also offline
- [ ] Docs and `docs/status.md` updated in the same commit

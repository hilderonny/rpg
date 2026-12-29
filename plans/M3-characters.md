# M3: Characters

## 0. Read first
1. `docs/status.md`, `docs/decisions/README.md`; open 0020, 0026, 0029, 0031, 0046, 0052, 0053.
2. `docs/architecture/`: `overview.md`, `data-model.md`, `world-editor.md`, `game-view.md`.
3. `plans/M3-mockups/`: `figuren.png`, `neu.png`, `testlauf.png`; `figures.js` holds the art of the walking hero.
4. Affected files: `app/domain/{game,file,movement,tileset,world,example}.js`, `app/storage/db.js`, `app/art/characters.js`, `app/ui/{game-page,game-scene,game-view,world-canvas,editor,tileset-list,tile-choice,tile-settings}.js`.
5. Baseline: working tree clean, `npm run check` green.

## 1. Decisions (binding)
| Topic | Decision |
|---|---|
| Look | The mockups are binding |
| Pictures | One tile and tile count per direction, an empty direction looks like "down" (0052) |
| Player | Exactly one character per game, marked with a star. The flag stays the start point |
| Operation | As in the world editor: choose a direction, click a tile, set the animation on the right |
| Example game | "Held" with four directions of four tiles, "Dorfälteste" with one tile |
| Not in M3 | Placing characters in worlds, blocking cells, kind of ground, swimming, jumping (0053), party in the save (M4), automatic mirroring |

## 2. Target state

### Data
```js
/** @typedef {{ id: string, name: string, looks: Record<Direction, Cell|null> }} Actor */
// Game gets: actors: Actor[], playerId: string|null
```
- An `Actor` is the template of 0020. `looks` reuses `Cell`; its tileset has usage `character`, any tile size.
- `playerId` names an actor; it is null exactly when there are no actors.
- Default duration of a look: 125 ms, an own constant beside `DEFAULT_DURATION`.
- File version 3, migration `addActors`: `actors: []`, `playerId: null`. IndexedDB version 3: apply the steps by `oldVersion`, so that a version 1 game gets `addWorlds` and then `addActors`. The untouched example is replaced as before.

### Rules (`app/domain/actor.js`, new, pure)
- `createActor`, `addActor`, `renameActor`, `duplicateActor` (copy right behind the original), `removeActor`, `setPlayer`, `setLook(game, id, direction, cell|null)`.
- The first actor becomes the player. Removing the player makes the first remaining one the player.
- `lookOf(actor, direction)`: the direction, else down, else the first set one of up, left, right, else null.
- `lookFor(actor, direction, tilesetId, tileId, following)`: a direction keeps count and duration when it gets another tile; an empty one takes those of "down", else 1 and 125. The count is limited to the tiles that follow.
- `Mover` gets `walked`: milliseconds spent in steps, counted per tick in `advance`. It survives a stop, so single steps alternate the feet.
- Walking shows `tileIndexAt(look, start, length, walked + look.duration)`: the first step begins with the second tile, not with the standing one. Without a step: the first tile.
- Deleting a tile or tileset empties the looks that use it (`removeTile`, `removeTileset`, beside `emptyCells`).

### Drawing (`game-scene.js`)
- The figure of the player replaces the placeholder. Without a player or without any look the placeholder stays.
- Pixels of a character are as large as those of the world, whatever the cell size.
- Anchor (0026, 0029): `cells = max(1, floor(tileWidth / cellWidth))`; the footprint starts `floor((cells - 1) / 2)` cells left of the anchor cell; the tile is centred on it, its lower edge is the lower edge of the cell.
- Shadow under the figure as in the mockup: 2 pixels high, footprint width minus 4.
- Everything on whole canvas pixels, as before. The covers of the cards show the player too.
- Export the sheet lookup of `world-canvas.js` instead of a second cache.

### Editor ("Figuren", between "Welten" and "Tilesets")
- Left: list with the look "down" as sign, a star at the player, menu "Umbenennen", "Duplizieren", "Löschen" (asks first). "Neue Figur" asks for the name only, then "Nach unten" is chosen.
- Middle: cross of four cards, in its centre the figure walking on the spot in the chosen direction. The chosen card moves, the others stand. Empty cards say "wie unten", or "noch leer" as long as "down" is empty too.
- Below: tilesets for characters, first "Leer" (empties the direction), then the tiles. A chosen direction opens the tileset of its tile.
- Right: tile, animation (count, duration), player. An empty direction shows a hint instead of tile and animation. "Als Spielfigur" only for the others.
- Large tiles are scaled to fit cards, list and strip.
- No tileset for characters: hint and button to the tilesets, as in the world editor. No character: invitation with "Neue Figur".
- Everything goes through `change(edit)`; choices are not stored and fall back to the first entry.
- Tileset editor: the questions before deleting or altering also name the characters concerned, for example "Das Tile gehört zu Held. Die Richtung dort wird leer."

## 3. Steps
1. `domain/actor.js`, `movement.js`, tileset changes. Tests first.
2. File and database version 3 with migrations.
3. Art and example game: use the hero of `plans/M3-mockups/figures.js` in `app/art/characters.js`, also for the landscape; keep the tile ids `held` and `dorfaelteste`.
4. Drawing in game, test run and covers.
5. Editor: `ui/actor-state.js`, `ui/actor-editor.js`, one component per panel. Take the shared parts of `tile-choice.js` and `tile-settings.js` out into components for both editors instead of copying them.
6. Questions in the tileset editor. `npm run precache`.
7. Try it as a hurried user: delete the tileset of the player, delete the player, only "up" set, tiles of 8 × 8, 24 × 24, 32 × 32, 48 × 48 and 64 × 64, count larger than the rest of the tileset, a second window.

## 4. Tests
- `actor`: first player, removing the player, fallback of directions, taking over count and duration, limit of the count.
- `movement`: `walked` does not depend on the frame length, stands still without a step, survives a stop.
- Tile at a moment: standing, first step begins with the second tile, single steps alternate, one tile only.
- Anchor and footprint as a pure function: 8, 16, 24, 32 and 48 wide on cells of 16.
- `tileset`: deleting empties looks; characters with altered animation are found.
- `file`: round trip, versions 1 and 2 become 3, `breakages` (unknown player, player missing although there are actors, look with a tile of a world tileset, unknown tile).
- `example`: every look refers to existing tiles, each direction of the hero has four.

## 5. Docs
- `docs/architecture/`: new `actor-editor.md` with index line, `data-model.md`, `game-view.md`, `world-editor.md` (shared components). `docs/glossary.md`: looks, player character. `README.md`. `docs/status.md`.

## 6. Acceptance
- [x] `npm run check` green
- [x] Checked in the running app at 1440x900 and 1100 px width, matches the mockups; playing at 390x844 and 844x390
- [x] A stored game of version 2, changed by the user, opens unchanged and still shows the placeholder
- [x] Paint a tile, make a character of it, set it as player, test, save, export, import, play
- [x] Docs and `docs/status.md` updated in the same commit

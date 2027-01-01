# Data model

Types are JSDoc in the code: `Game`, `Tileset`, `Tile`, `World`, `Layer`, `Cell`, `Start`, `Actor`, `Thing`, `Template`, `Placed`, `Rule`, `Block`, `Item`, `Sound`, `Song`, `Design`, `Save` in `app/domain/game.js`, `GameFile` in `app/domain/file.js`, `GameRecord` in `app/storage/db.js`.

## Rules
- `Tile.pixels` has width × height bytes, each a palette slot 0 to 63. Slot 0 is the empty colour (0038).
- `Game.palette` has 64 entries `#rrggbbaa`, lower case.
- Tile sizes are 8 to 64 per side. Ids are unique within their list and unchangeable; references use ids, never positions (0033).
- A `Cell` shows a tile of a world tileset whose tile size is the cell size of the world. Cells are never modified, so equal ones may share one object.
- A world has 1 to 2000 cells per side (0096) and at least one layer, the lowest first. `characterLayerId` names one of them, which has no drift (0044).
- `World.blocked` has one byte per cell (0048). `Game.start` lies inside its world or is null; its `facing` wins over that of the player character (0072).
- An `Actor` has at least one `Look`, the first counts at the beginning (0081). Its `directions` hold a `Cell` of a character tileset of any tile size, or null (0052). `playerId` names an actor and is null exactly without actors.
- A `Placed` refers with `thingId` to its template, an object or a character, and lies inside its world, at most one per cell. It stores only what differs: `values`, `rules`.
- Ids of things and actors together are unique. Fixed properties (`FIXED_IDS`) are no `Property`: "picture", "walkable" of objects, "facing", "look", "visible" of characters.
- Ids of rules and blocks are unique within an object. A target or property that is gone is null, never a dead id. The type of `Property.initial` is the type of the property.
- A block may mean 'player' in every world, also in a game without characters; then its property is null.
- Only a "Setze" block may mean all objects of a template (`allOf`, 0061).
- `World.origin` is the cell that was the upper left one at creation; resizing moves it. Places in saves and goals of "goto" blocks count from it; a goal lies inside its world.
- `Game.design.frame` has nine fields, row by row: null or a tile of a world tileset of 16 x 16. Its colours are palette slots or null (0073, 0074). `buttons` has such a tile or null for each button (0091).
- The text of "say" and "ask" has at most one line break, which divides its two lines (0075).
- `Item.picture` is a tile of any world tileset or null, `grants` names yes/no properties of the player character. A block means the number of an item with the property `item:<id>` (`itemProperty`), only in "Falls" on the player.
- `World.songId` names a song or is null. Neither a sound nor a song is ever a dead id, see [sound.md](sound.md).
- Limits of logic are constants in `domain/logic.js`.
- An animation may be longer than the rest of its tileset, after deleting tiles; `domain/animation.js` shortens it when drawing.
- Domain functions return new objects and get ids through `newId`.

`readContent` in `file.js` enforces these rules on import.

## IndexedDB
Database `hilderonny-rpg`, version 17; the origin is shared with other projects.

| Store | Key | Content |
|---|---|---|
| `games` | `id` | `GameRecord`: game, `modifiedAt` (0 = example as supplied), `exportedAt` |
| `saves` | `id`, index `gameId` | `Save`: the progress (`mark` null, the latest counts) and bookmarks (0101) |

The example game is added when the database is created, so a deleted one stays deleted. An upgrade replaces it if it is untouched.

## Save
- `Save` holds only what differs from the beginning (`beginWorlds`, `beginItems`), so changes in the editor count for everything the player has not touched.
- `file.js` checks ranges and types. References may be dead: `resumePlay` in `save.js` ignores them. A new field of `Play` or `ThingState` that must survive belongs in `toSave`, `resumePlay` and `readSave`.

## Game file
`<YYYY-MM-DD-HH-mm> <name>.rpg.json`: `{ format, version, game, saves }`, version 18, bytes as base64. A layer has `cells`, each different cell once, and `positions`: per cell of the world a number in that list from 1 on, 0 for empty, as 16 bits little endian.

New or changed field:
1. Type, and reading in `file.js`: unknown fields are dropped there.
2. Raise `VERSION` and add the step to `MIGRATIONS`.
3. Stored games and saves in IndexedDB need the same step in `onupgradeneeded` of `storage/db.js`: share the function, as `addOrigins`, and apply the steps by `oldVersion`.
4. Add an invalid case to `breakages` in `tests/unit/file.test.mjs`.

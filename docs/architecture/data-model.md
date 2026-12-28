# Data model

Types are JSDoc in the code: `Game`, `Tileset`, `Tile`, `Stamp`, `Save` in `app/domain/game.js`, `GameFile` in `app/domain/file.js`, `GameRecord` in `app/storage/db.js`.

## Rules
- `Tile.pixels` has width × height bytes, each a palette slot 0 to 63. Slot 0 is the empty colour (0038).
- `Game.palette` has 64 entries `#rrggbbaa`, lower case.
- Tile sizes are 8 to 64 per side. Ids are unique within their list and unchangeable; references use ids, never positions (0033).
- Stamp cells refer to tiles of the stamp's tileset and lie inside the stamp. A stamp has at most 8 × 8 tiles.
- Domain functions return new objects and get ids through `newId`.

`readContent` in `file.js` enforces these rules on import.

## IndexedDB
Database `hilderonny-rpg`, version 1; the origin is shared with other projects.

| Store | Key | Content |
|---|---|---|
| `games` | `id` | `GameRecord`: game, `modifiedAt` (0 = example as supplied), `exportedAt` |
| `saves` | `id`, index `gameId` | `Save` |

The example game is added when the database is created, so a deleted one stays deleted.

## Game file
`<name>.rpg.json`: `{ format, version, game, saves }`, pixels as base64.

New or changed field:
1. Type, and reading in `file.js`: unknown fields are dropped there.
2. Raise `VERSION` and add the step to `MIGRATIONS`.
3. Stored games in IndexedDB need the same step in `onupgradeneeded`; there has been none so far.
4. Add an invalid case to `breakages` in `tests/unit/file.test.mjs`.

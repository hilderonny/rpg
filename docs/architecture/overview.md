# Overview

`app/` is served as it is, locally by `npm start`, in production by GitHub Pages (0016, 0019).

| Folder | Content | May import |
|---|---|---|
| `app/domain/` | pure logic: game, painting, tilesets, worlds, characters, objects, logic, running game, save, movement, input, start, animation, camera, working copy, palette, game file, example game | `domain/`, `art/` |
| `app/art/` | pictures drawn by code as palette slots | `domain/`, `art/` |
| `app/storage/` | IndexedDB, download and file picker | `domain/` |
| `app/ui/` | Vue components, styles, landscape | everything |
| `app/handbuch/` | user manual, see `manual.md` | – |
| `app/vendor/`, `app/fonts/` | Vue and fonts with licences | – |

The first two rows are tested (`tests/unit/structure.test.mjs`).

## State
- `app/ui/store.js` owns all records and every action on them. Components never call `db.js`.
- Records are replaced, never modified. Whatever goes into a game is held in a `shallowRef`: `ref` makes proxies of objects, which IndexedDB refuses to store.
- Every action of the store writes at once. `updateGame` in `db.js` reads and writes in one transaction, and calls `commit()`: without it Chrome drops a write when the page closes right after.
- The store keeps the saves of each game beside the records (`findSave`, `findMarks`), without touching `modifiedAt`.
- Windows inform each other through a `BroadcastChannel` and reload (0039); 'saves' reloads only those, as games are large. `modifiedAt` tells versions of a game apart.

## Working copy (0046)
- `ui/workspace.js` holds the copy of the open game for all editors (`useWorkspace()`); the rules are in `domain/working-copy.js`. Editors change it only through `change(edit)`.
- `isChanged` compares by reference: an edit that changes nothing must return the same game.
- `leave(action)` asks before an action that needs a stored game. `ui/leaving.js` does the same for other addresses and for closing the page.
- `save()` is refused if another window has stored the game since; the user then decides. Dialogs can therefore refer to deleted things: domain functions ignore those.
- `ui/game-page.js` keeps the editors once opened and hides the inactive ones, also below 1100 px. Dialogs live in `body`, so they stay visible.

## Interface
- Components are template strings. Basic ones (button, dialog, name dialog, menu, tile picture) are in `ui/base.js`, colours and frames are variables in `ui/styles.css`.
- Addresses: `#/` start screen, `#/spiel/<id>` editors of a game, `#/spielen/<id>` playing it (`ui/app.js`).
- `ui/pictures.js` turns pixel arrays into canvases; `ui/landscape.js` draws background and covers.
- Messages for the user: set `problem` in the store.

## Offline
`sw.js` answers from the network, offline from a copy of one version (0040). After any change in `app/`: `npm run precache`.

`tools/icons.mjs` draws the app icons.

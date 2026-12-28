# Overview

`app/` is served as it is, locally by `npm start`, in production by GitHub Pages (0016, 0019).

| Folder | Content | May import |
|---|---|---|
| `app/domain/` | pure logic: game, painting, tilesets, undo, palette, game file, example game | `domain/`, `art/` |
| `app/art/` | pictures drawn by code as palette slots | `domain/`, `art/` |
| `app/storage/` | IndexedDB, autosave, download and file picker | `domain/` |
| `app/ui/` | Vue components, styles, landscape | everything |
| `app/vendor/`, `app/fonts/` | Vue and fonts with licences | – |

The first two rows are tested (`tests/unit/structure.test.mjs`).

## State
- `app/ui/store.js` owns all records and every action on them. Components never call `db.js`.
- Records are replaced, never modified (`shallowRef`). Pixel arrays stay plain, so IndexedDB can store them.
- `changeGame(id, change)` is the way to edit a game: shows the change, saves after 500 ms and when the page is hidden. Creating, importing and deleting write at once.
- `putGame` calls `transaction.commit()`: without it Chrome drops a write when the page closes right after.
- Windows inform each other through a `BroadcastChannel` and reload (0039).

## Interface
- Components are template strings. Basic ones (button, dialog, name dialog, menu, tile picture) are in `ui/base.js`, colours and frames are variables in `ui/styles.css`.
- Addresses: `#/` start screen, `#/spiel/<id>` tileset editor of a game (`ui/app.js`).
- `ui/pictures.js` turns pixel arrays into canvases; `ui/landscape.js` draws background and covers.
- Messages for the user: set `problem` in the store.

## Offline
`sw.js` answers from the network, offline from a copy of one version (0040). After any change in `app/`: `npm run precache`.

`tools/icons.mjs` draws the app icons.

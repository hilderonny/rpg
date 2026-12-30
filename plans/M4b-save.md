# M4b: Save

## 0. Read first
1. `docs/status.md`, `docs/decisions/README.md`; open 0014, 0022, 0039, 0046, 0059 and the assumptions of M4a.
2. `docs/architecture/`: `overview.md`, `data-model.md`, `game-view.md`, `objects.md`.
3. `plans/M4-mockups/spiel.png`: card and menu.
4. Affected files: `app/domain/{game,file,play}.js`, `app/storage/db.js`, `app/ui/{store,play-page,game-view,game-card,game-scene,start-screen,texts}.js`.
5. Baseline: M4a done, working tree clean, `npm run check` green.

## 1. Decisions (binding)
| Topic | Decision |
|---|---|
| Saving | By itself, one save per game (0059) |
| Card | "Weiterspielen" instead of "Spielen" as soon as there is a save; "Von vorn beginnen" first in "Mehr"; line "Spielstand von heute, 21:15" |
| Test run | Neither reads nor writes a save |
| Changed game | The save stays usable (0014) |
| Not in M4b | Several saves, saving by hand, a save in the middle of a text |

## 2. Target state

### Data
```js
/** @typedef {{ id: string, gameId: string, savedAt: number, party: { actorId: string }[], worldId: string, x: number, y: number, facing: Direction,
 *   worlds: Record<string, Record<string, Partial<ThingState>>>, runs: Run[] }} Save */
```
- `worlds` holds per world and placed object only what differs from the beginning of the game. So changes made later in the editor take effect for everything the player has not touched.
- `runs` are stored with their remaining blocks and the motions in `worlds`, so a chain that was interrupted goes on.
- A text that is open is stored as a "say" block at the front of its run and is shown again.
- File and database version 5: saves of older versions carried no content and are dropped (`saves: []`).
- Reading checks ranges and types, but tolerates references to things that no longer exist.

### Rules (`app/domain/save.js`, new, pure)
- `toSave(game, play, { id, savedAt })` and `resumePlay(game, save)`.
- Resuming begins the game as usual and lays the differences over it. Unknown worlds, placed objects and properties, values of another type and pictures without a tile are ignored; runs of missing objects are dropped.
- If the world is missing, or the cell lies outside or is not free, the player stands at the start; everything else is kept. A step in progress is stored as the cell it leads to.
- The party has one member. On resuming, the character with the star is played.

### Storing
- `GameView` emits `progress` with the play; `play-page.js` stores it: at most once per second, and at once when the page is hidden or left. Nothing is written while nothing has changed.
- `putSave` in `db.js` writes in one transaction and only if the game still exists; `commit()` as in `updateGame`. It leaves `modifiedAt` and `exportedAt` of the game alone.
- `store.js` keeps the save of each game beside the records, for the cards. Other windows are told through the channel.
- If writing fails, the message appears once per session of playing, and the game goes on.
- Two windows playing the same game: the last one wins.

### Interface
- Cards: cover shows place and objects of the save. The reminder to export stays and comes behind the save text.
- "Von vorn beginnen" asks "Dein Spielstand geht dabei verloren.", then deletes the save and opens the game.
- Overwriting an existing game by import: the question names both saves with their times, if there are any.
- Export contains the save, duplicating copies it; both work already.

## 3. Steps
1. `domain/save.js` with tests, version 5.
2. `db.js`, `store.js`, `play-page.js`.
3. Card, menu, questions, cover. `npm run precache`.
4. Try it as a hurried user: close the tab during a step, a text and a slow movement; delete the game while it is played in another window; delete the world, the door or the property of the save in the editor; block the cell of the player; full storage; replace the game by an older file.
5. Review with a subagent (0007).

## 4. Tests
- `save`: play, store, read, resume gives the same state, also in the middle of a chain, a movement and a text; only differences are stored; every kind of missing reference; the cell of the player is no longer free.
- `file`: round trip with a save, versions 1 to 4 become 5, `breakages` for wrong types and ranges.
- `texts`: text of the save today, yesterday, earlier.

## 5. Docs
- `docs/architecture/`: `data-model.md`, `game-view.md`, `overview.md` (store). `docs/glossary.md`: Spielstand. `README.md`, `docs/status.md`.

## 6. Acceptance
- [ ] `npm run check` green
- [ ] Checked in the running app at 1440x900 and 390x844, matches the mockup
- [ ] Open the door, close the tab, "Weiterspielen": the door is open; export, delete, import: still open
- [ ] Docs and `docs/status.md` updated in the same commit

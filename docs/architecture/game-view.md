# Game: test run and playing

| File in `app/` | Content |
|---|---|
| `domain/play.js` | everything that changes while playing, see [objects.md](objects.md) |
| `domain/save.js` | `toSave`, `resumePlay`: running game to save and back |
| `domain/movement.js` | steps and forced movements from cell to cell, in fixed ticks |
| `domain/actor.js` | which tile the player shows, where it lies on the cell |
| `domain/controls.js` | wanted direction from keys and the cross |
| `domain/start.js` | flag, beginning of a game |
| `domain/camera.js` | `playZoom`, `followView` |
| `ui/game-view.js` | loop, input, head line; used only by `saved-play.js` |
| `ui/saved-play.js` | `SavedPlay`: a game with its save and bookmarks, in `game-page.js` (test run) and `play-page.js` (`#/spielen/<id>`) |
| `ui/marks-dialog.js` | the list of bookmarks |
| `ui/game-scene.js` | `drawScene`: layers, objects and characters, layers above; also the cover of a card. `drawActor`: one character, or a placeholder without a look |

## State
- Whoever is lower on the screen is in front, except a walkable object that is being entered (`inDrawingOrder`).
- `GameView` keeps the game it began with; `replace(play)` goes on elsewhere. The test run gets the working copy; games are never modified, so nothing can leak back.
- During the test run the editors stay mounted, hidden and not `active`; so choice and view are kept.
- `Mover.x`, `y` stay the cell being left until the step ends. `Play.rest` is time that does not fill a tick; `placeOf` shows it, so movement is smooth at any frame rate.
- `Mover.walked` counts whole ticks and survives a stop, so single steps alternate the feet. A step shows the second tile first, as the first one stands.
- `controls` holds by source, because two keys can mean one direction. `tapped` keeps a short press until `advancePlay` has used it.
- `Mover.motion` is a movement by a block. It waits for the end of the step, then the keys have no effect until it ends.
- The button A, Space and Enter call `interact`; with an open text they and every other press only turn or close it, see [design.md](design.md).
- With the bag open the game stands still, see [items.md](items.md).
- With answers shown only a chosen one goes on: taken on pointer down, as a second finger gives no click, and never by a held key. `READING` protects against hurried presses. Directions move the choice and never reach `controls`.
- The world shown is that of `play.worldId`; `darknessOf` gives the fade of a passage, `darken` draws it on the canvas.
- `time` runs with the loop: it stands still while the page is hidden and drives animations and drift.

## Saving (0101)
- `GameView` emits `progress` each frame; `saved-play.js` compares at most once per second with what is stored, and at once when the page is hidden, closed or left. `reachable` is the last state to which the player can return anyway; only if they played on from it, `goTo` makes an automatic bookmark. An idle window yields to another one, see [characters-in-worlds.md](characters-in-worlds.md).
- `putSave` asks the database for nothing before it writes: while a page closes, no answer arrives.
- `resumePlay` keeps one rule of the running game: a movement has exactly one run that waits for it. Otherwise the mover would never be free again.
- A passage is stored as finished. The player also resumes on a blocked cell if a goal lies there, because portals lead onto such cells too.
- An open text or question is the first block of the first run; resuming opens it before the first picture.

## Traps
- A lost `keyup` makes the figure walk on. `letGo` releases everything on blur, hiding and Meta (macOS).
- The cross must stay mounted while a finger is on it, else its `pointerup` is lost.
- Zoom, figure and view lie on whole canvas pixels; otherwise figure and ground tremble against each other.

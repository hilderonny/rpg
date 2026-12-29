# Game: test run and playing

| File in `app/` | Content |
|---|---|
| `domain/movement.js` | steps from cell to cell, `advance` in fixed time steps |
| `domain/actor.js` | which tile the player shows, where it lies on the cell |
| `domain/controls.js` | wanted direction from keys and the cross |
| `domain/start.js` | flag, beginning of a game |
| `domain/camera.js` | `playZoom`, `followView` |
| `ui/game-view.js` | loop, input, head line; used by `game-page.js` (test run) and `play-page.js` (`#/spielen/<id>`) |
| `ui/game-scene.js` | `drawScene`: layers, figure, layers above; also the cover of a card. `drawActor`: one character, or a placeholder without a look |

## State
- `GameView` keeps the game and start it began with. The test run gets the working copy; games are never modified, so nothing can leak back.
- During the test run the editors stay mounted, hidden and not `active`; so choice and view are kept.
- `Mover.x`, `y` stay the cell being left until the step ends. `rest` is time that does not fill a tick; `placeOf` shows it, so movement is smooth at any frame rate.
- `Mover.walked` counts whole ticks and survives a stop, so single steps alternate the feet. A step shows the second tile first, as the first one stands.
- `controls` holds by source, because two keys can mean one direction. `tapped` keeps a short press until `advance` has used it.
- `time` runs with the loop: it stands still while the page is hidden and drives animations and drift.

## Traps
- A lost `keyup` makes the figure walk on. `letGo` releases everything on blur, hiding and Meta (macOS).
- The cross must stay mounted while a finger is on it, else its `pointerup` is lost.
- Zoom, figure and view lie on whole canvas pixels; otherwise figure and ground tremble against each other.

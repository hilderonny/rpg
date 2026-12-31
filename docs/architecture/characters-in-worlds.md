# Characters in worlds

A character is a template like an object: `domain/template.js` serves both, `isActor` tells them apart. Placed ones, logic and running are described in [objects.md](objects.md); here only what is special, looks and jumps in [obstacles-and-looks.md](obstacles-and-looks.md). Decisions: 0067, 0069, 0070.

## State in the running game
- `ThingState` with `facing` and `walked` (`isFigure`). It has no picture; `isWalkable` is true exactly while it is invisible, so `isFree` needs no second rule. "sichtbar" reads and sets the reverse.
- `lookAt(cell)` tells `someone` (player, characters) from `closed` (borders, blocked cells, objects).

## "Immer wieder"
- `startRepeating` starts every "repeat" rule in the world of the player that has no run. A rule without time so runs once per tick.
- `isBusy(id)`: a run that does not repeat belongs to the character, moves it, or still has a block that moves or turns it. Meanwhile its repeating runs rest: no block starts, "Warte" stands still. A movement that has begun ends.
- Setting "Blickrichtung" waits until the character stands; nobody walks backwards.
- "Warte" counts ticks in `Run.ticks`, only while its world is that of the player and no text is open.

## Movement
- `settleWay` settles the direction when the block starts. Chance comes from `Play.seed` (`random.js`); the interface passes the first one, tests a fixed one.
- `Motion.way` keeps what the block wanted, `direction` where it goes.
- A fixed direction waits for player and characters: at the start the block is `busy`, in the middle `keepRest` puts a block with the rest in front of the run. So a path back and forth never shifts. Two characters that meet head-on on one path wait for each other for good; that is the rule of 0067, authors have to give them separate paths.
- `leavesWayOut`: "zur Spielfigur" never takes the last free cell beside the player.
- `push`: if the player keeps walking against a follower (any rule with "Bewege Dieses zur Spielfigur"), it steps aside through a run `give-way` and stays there for a moment. Else a follower could lock the player into a dead end, and the save would keep it so.

## Speaking
- `interact` asks a character before an object in the same cell, never an invisible one or one that a rule without repetition is moving.
- `Play.hailed` is a character spoken to while walking. It hurries to the next cell, turns, then its rules start; until then the player does not walk.

## The player character remembers (0068)
- `Play.values` holds its own properties for all worlds, the target 'player' means them. Setting one starts no rules, as its logic does not run.
- `playWith` in `actor.js` hands the properties that blocks use to another player character, with the same ids; so blocks and saves go on fitting.

## Drawing
`shownOf` turns states into what `drawThings` draws, for game, covers and editors; `inDrawingOrder` in `actor.js` sorts by row. Invisible characters are left out by `drawScene` and faint in the editors.

## Traps
- Characters move by themselves, so an idle window has progress too. `play-page.js` therefore stores nothing while the player stands still if another window has stored since.
- A save can be older than a character that was placed on the player's cell: `resumePlay` ignores characters there, else the player would be thrown back to the start.

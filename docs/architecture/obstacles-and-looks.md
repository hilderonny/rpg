# Obstacles, jumps and looks

Water, gaps, cliffs and boulders are objects that are not walkable; their rules decide (0080, 0082, 0086). Characters have several looks with their own pace (0081). Running of rules in general: [objects.md](objects.md).

## Bumping
- `Stage.walk` finds the wanted cell closed and calls `bump`: rules with the trigger "bump" start and `work` runs in the same tick, so swimming from cell to cell has no pause. Not on cells that the world blocks, not against walkable or moving objects.
- `Play.bumped` remembers direction and objects, so that one push starts a rule once. Letting go, another direction or another cell of the player forgets it. It is not saved.
- "admit" (`Stage.admit`) works only in a run whose rule has the trigger "bump", while the player stands beside the object and faces it. It passes this object only; whatever else is in the cell still blocks.
- "leave" of the old cell comes before "enter" of the new one. So between two cells of water the look is set back and set again in one tick, unseen.
- An object that is not walkable can always be left. In the middle of water without the ability the next cell of water stays closed, but every free cell beside is open.

## Moving
- 'ahead' is settled when the block starts (`settleWay`): the player and characters look themselves, an object goes where the player looks. `keepRest` stores the settled direction.
- A jump is one long step: `x`, `y` stay at the start until it lands, `cellsOf` names start and goal. No "enter" or "leave" on the way. If the goal is not free it only turns, and never waits.
- A jump is drawn flat; the height is painted in the tiles of a look (0087). `inDrawingOrder` puts who `isJumping` in front of all.
- `walked` goes on from step to step, so an animation begins at any of its tiles, also after a change of the look. Without movement only the first tile shows.

## Looks
- `lookOf(actor, lookId, direction)`: the direction, else "down" of the same look, else the same in the first look. An unknown or missing id means the first look.
- `Play.look` for the player, `ThingState.look` for characters. `Stage.stepTime` reads the pace when a step begins; "Bewege" keeps its duration.
- The first look of every character has the id `gehen`, so blocks that mean it go on fitting when another character is played. For all others `countLostLooks` counts what `playWith` would empty, and the interface asks first.
- An empty look value skips the block, with "Falls" both branches.
- A portal does not change the look: if it lies in water, its rule should set it.

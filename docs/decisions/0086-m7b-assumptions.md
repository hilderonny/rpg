# 0086 – Details of building bumping, jumping and looks

- **Status:** assumption
- **Date:** 2026-12-31

## Context
Building M7b needed these details, which neither the mockups nor 0082 show.

## Decision
Blocks:
- "angestoßen" and "Lass die Spielfigur darauf" are offered only for objects.
- An object that is moving is not bumped until it stands.
- A jump never waits: if its goal is not free, the figure turns and the rule goes on.
- A block without a look is skipped, "Falls" with both branches.
- A portal does not change the look; its rule can do that.

Looks:
- New ones are placed at the end, copies behind their original. There is no sorting, so the first one stays the one at the beginning.
- The first look of every character counts as the same one for blocks. If another character is to be played that lacks a used look, the app asks first, because these blocks lose their look.
- In the middle of the character editor the ground passes with the pace of the look.
- A placed character shows the choice of its look only if it has more than one.

Example game:
- The boots are in the chest in the house, the fins behind the crevice, an apple on the island in the pond. A cliff leads out of the corner behind the crevice.

## Rationale
Nobody gets stuck, and the menus show only what makes sense.

## Alternatives
- Matching looks of different characters by name: renaming one would silently change blocks.

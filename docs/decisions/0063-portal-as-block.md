# 0063 – A portal is a logic block

- **Status:** accepted
- **Date:** 2026-12-30

## Context
Worlds need connections. The owner proposed to use logic blocks: "Wenn Feld betreten, öffne Welt Z und platziere Spieler auf Feld XY mit Blickrichtung rechts".

## Decision
- A sixth block "Öffne Welt" with goal and facing. Any object with any trigger can be a portal, so a lever or a chest too.
- The goal is clicked on the map in a dialog with all worlds, the same in the editors of worlds and objects. Blocked cells cannot be chosen.
- The picture gets dark for a moment.
- Arriving does not count as entering, else two portals would throw the player back and forth.
- The world that is left stands still and stays as it was.
- The way back is a portal of its own.
- The goal may be in the same world.
- The example game gets a house as its second world.

## Rationale
No new concept: whoever knows the blocks can build portals.

## Alternatives
- Portals as an own kind of object: a second way beside the logic.
- Choosing the goal in the world editor itself, by going to the other world: loses the place being edited and does not work for templates.
- Creating both directions at once: more to explain, and the ways often differ.

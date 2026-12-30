# 0056 – Logic is built from own blocks

- **Status:** accepted
- **Date:** 2026-12-30

## Context
0015 asks for events that are clicked together. The first mockups linked objects in a separate step; the owner found that complicated and asked for the comfort of Blockly.

## Decision
- Five blocks that are dragged and nested: "Wenn", "Falls … sonst", "Setze … auf", "Zeige Text", "Bewege".
- Another object is chosen inside the block, by a click on it in the world. There are no separate links.
- "Bewege" moves the player or an object by a number of cells; its speed is given as the total duration in milliseconds, so that very slow movements are possible.
- Own Vue components in the style of the app, no Blockly.

## Rationale
Chains, consequences and conditions can be read from top to bottom, and later milestones only add triggers, properties and blocks.

## Alternatives
- Blockly: works without a build step and offline, but about 700 KB, foreign look, a second library (0019). The owner wants its comfort, not the library.
- A table of trigger and actions with linked objects: rejected as not intuitive.
- Speed in cells per second: awkward below one.

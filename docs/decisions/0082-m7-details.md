# 0082 – Details of items, bumping and looks

- **Status:** assumption
- **Date:** 2026-12-31

## Context
Planning M7 left these details, which the mockups do not show.

## Decision
Items:
- At most 99 of each. "Nimm" takes what is there, never below zero.
- "Gib" shows no text by itself.
- The bag stands in the order of the editor and hides what the player does not have. Its button appears only in games with items; the key is I.
- While the bag is open the game stands still.

Bumping and jumping:
- It starts once per push, so a text does not reopen while the direction is held.
- Only the player bumps. Other characters treat such objects as walls.
- A cell blocked in the world stays blocked, whatever an object on it says.
- A jump needs only a free goal; otherwise the player just turns. It has no picture of its own.
- For objects "in Blickrichtung" means the direction of the player, so a boulder can be pushed.
- Whoever loses the fins in the water can still get out.

Looks:
- An empty direction looks like "down" of the same look, then like the first look.
- The pace counts for steps the player steers. "Bewege" keeps its duration.

## Rationale
Nobody gets stuck, and every block does what can be read.

## Alternatives
- A text for every item received: the author may want other words.

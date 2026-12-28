# 0044 – One layer per world is where characters move

- **Status:** accepted
- **Date:** 2026-12-28

## Context
0027 let characters walk on every layer and change it on stairs, for bridges to cross above and below. The owner does not want bridges and stairs.

## Decision
- A world keeps its ordered list of any number of layers (0025), each with name, opacity and own movement.
- Exactly one layer is marked as the one characters move on. They are drawn directly after it; everything above covers them. Characters are sorted by the game, lower on screen in front.
- A position is world, x and y. Nothing changes the layer.
- Walkability exists once per world and applies to that layer. Every cell is walkable at first; there is no default per layer.

## Rationale
One rule instead of three (walkable layers, layer in positions, transition cells).

## Alternatives
- Several walkable layers with stairs (0027): rejected by the owner.
- Default "walkable or blocked" per layer: rejected by the owner.

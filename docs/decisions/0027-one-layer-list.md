# 0027 – One layer list replaces height levels

- **Status:** superseded by 0044
- **Date:** 2026-12-28

## Context
0023 introduced walkable height levels, 0025 drawing layers. Two concepts for the same stack are confusing.

## Decision
- Each world has one ordered layer list. It covers both walkable heights and drawing order.
- A position is x, y and layer. It refers to the layer's stable id, not its index.
- A layer has a name, walkable or not, opacity and own movement (fog, clouds).
- A character is drawn directly after the layer it stands on; everything above covers it. Characters on the same layer are sorted by the game, lower on screen in front.
- Transition cells such as stairs change the layer.

## Rationale
One concept to edit. Stable ids keep positions and saves valid when a layer is inserted.

## Alternatives
- Separate height levels and drawing layers (0023, 0025).

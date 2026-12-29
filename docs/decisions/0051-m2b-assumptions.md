# 0051 – Details of walkability, test run and playing

- **Status:** assumption
- **Date:** 2026-12-29

## Context
The plan M2b left these details open.

## Decision
- In the walkability view only the layers above the characters fade. The ground stays clear, as in the mockup.
- In the test run the world stays below the head line, so that the uppermost row can be seen.
- "Testen" exists in both editors and needs the width of a PC, as they do. With a flag it starts at the flag, also if another world is open.
- A direction tapped during a step is walked afterwards.
- The size dialog also counts blocked cells as lost and says when the flag gets lost.
- The placeholder figure grows with the cells of the world, by whole numbers.
- Empty cells show the dark desk colour in the game.
- Drifting layers move in the game only; the editor shows them where they are painted.

## Rationale
The smallest step that keeps painting, testing and walking predictable.

## Alternatives
- Fading the ground too, as with tiles: what has to be blocked could hardly be seen.

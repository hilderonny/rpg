# 0012 – Editor and game are separate modes

- **Status:** accepted
- **Date:** 2026-12-28

## Context
The owner first wanted building to be part of playing, then reversed this on 2026-12-28.

## Decision
- One PWA with two modes. Editor: mainly PC, mouse and keyboard. Game: smartphone, tablet and PC, touch and keyboard.
- The owner's stage order in `docs/spec.md` is binding. A test run with a placeholder figure exists from the world editor on.

## Rationale
Separation makes both interfaces simpler. The test run gives something playable early.

## Alternatives
- Building as a game element (build bar, book of things, dream threads): dropped by the owner.

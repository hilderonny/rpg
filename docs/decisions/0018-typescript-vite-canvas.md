# 0018 – TypeScript, Vite, Canvas 2D, no game engine

- **Status:** superseded by 0019
- **Date:** 2026-12-28

## Context
Proposed in the spec; the owner did not object but did not confirm it explicitly.

## Decision
TypeScript with Vite. Tiles are drawn on Canvas 2D by code shared by editor and game. Data is kept in IndexedDB.

## Rationale
Tiles and field-wise movement need no engine. Cost: movement, collision and animation are written by hand.

## Alternatives
- Phaser or PixiJS: a large dependency for little use here.
- RPG Maker: no own editor in the browser.

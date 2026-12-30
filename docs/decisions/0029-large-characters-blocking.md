# 0029 – Blocking cells of large characters are configurable

- **Status:** accepted
- **Date:** 2026-12-28
- **Note:** not built with M6, see 0067.

## Context
0026 left open what the cells besides the anchor do.

## Decision
- Per character the owner sets which cells of its footprint block other characters.
- These cells do not check obstacles: a large character may reach into walls; the owner builds enough room.
- With an even width the anchor is the left one of the two middle cells.

## Rationale
Movement stays a check of one cell.

## Alternatives
- All cells block, or none.

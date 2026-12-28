# 0032 – Stamps, and walkability per direction

- **Status:** superseded by 0043
- **Date:** 2026-12-28
- **Note:** directions are now in 0045.

## Context
With all meaning on cells (0028), painting large worlds would need much manual work. Cliffs need one-way movement.

## Decision
- A stamp stores one tile or a group with cell properties, also across layers, for example a tree with a blocked trunk and its top on a higher layer. Placing sets everything at once; the cells stay editable one by one.
- Walkability is set per direction, separately for entering and leaving a cell.

## Rationale
Stamps save work without giving tiles a meaning.

## Alternatives
- Default properties on tiles: contradicts 0028.

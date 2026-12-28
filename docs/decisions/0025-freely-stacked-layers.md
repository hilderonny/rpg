# 0025 – Any number of layers per world decides what covers what

- **Status:** accepted
- **Date:** 2026-12-28
- **Note:** the open point is settled in 0027, now 0044.

## Context
Treetops and roofs must cover characters behind them. Claude proposed sorting by foot point plus an "above characters" tile property.

## Decision
- A world has any number of ordered layers, drawn from bottom to top. The owner places treetops on a higher layer, so they are drawn later.
- The same mechanism serves fog, clouds and the water surface while diving.
- No foot-point sorting or "above characters" property as an editing concept.
- Open: whether this list also replaces the levels of 0023 (section "Zu klären" in `docs/spec.md`).

## Rationale
What covers what is directly visible while editing.

## Alternatives
- Foot-point sorting with a tile property: not obvious while editing, rejected by the owner.

# 0045 – Direction of movement is set by leaving only

- **Status:** superseded by 0048
- **Date:** 2026-12-28

## Context
0032 set directions separately for entering and leaving a cell.

## Decision
- A cell is walkable or blocked. In addition each of its four sides can be closed for leaving.
- A step is possible if the side of the current cell is open and the target cell lies in the world and is not blocked. There is no setting for entering; it follows from the neighbour.
- A cliff to jump down: the cliff cells can be left downwards only, the cells below cannot be left upwards.

## Rationale
One set of directions is easier to understand and expresses the same.

## Alternatives
- Separate directions for entering: redundant, rejected by the owner.

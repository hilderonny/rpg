# 0075 – Texts have a field for each of their two lines

- **Status:** accepted
- **Date:** 2026-12-31

## Context
While M11 was being built the owner asked to decide which text stands in the first and which in the second line of a dialogue.

## Decision
- The block "Zeige" has two text fields, one per line.
- Longer dialogues are several "Zeige" blocks one after the other.

## Rationale
The owner composes dialogues line by line, and what is built is what is seen.

## Alternatives
- One field with a line break: hides that there are exactly two lines.

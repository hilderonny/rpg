# 0039 – Behaviour of example game, export reminder and import

- **Status:** assumption
- **Date:** 2026-12-28
- **Note:** the owner accepted three points on 2026-12-28: early highlight, saves copied when duplicating, last change wins between windows.

## Context
The plan M1a left these details open.

## Decision
- The example game has the fixed id `beispielspiel`, so its file replaces it on another device. Restoring adds a second one with a new id while the first exists. Untouched it has `modifiedAt` 0 and is listed last; other games are sorted by last change.
- A changed game that was never exported is highlighted at once, not after 7 days.
- An import sets `exportedAt` to now, because the file exists.
- Duplicating copies the saves too.
- Ids in files are 1 to 100 letters, digits, `_` or `-`; they are part of addresses (`#/spiel/<id>`).
- Several open windows follow each other's changes; the last change to a game wins.

## Rationale
Local data can be lost, so the reminder errs on the early side. A fixed id makes the way PC to phone work for the example as for any other game.

## Alternatives
- Remember when a game was created and wait 7 days: one more field, and a week without protection.

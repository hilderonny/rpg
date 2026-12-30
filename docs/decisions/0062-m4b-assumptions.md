# 0062 – Details of the save

- **Status:** assumption
- **Date:** 2026-12-30

## Context
The plan M4b and its mockup left these details open, or the review showed gaps.

## Decision
Seen by the user:
- Opening a game and leaving it without doing anything makes no save.
- With a save, the card names the export only when it is overdue.
- The message about failed saving comes once per session of playing; the app keeps trying.
- A game deleted in another window can be played to the end, but nothing is stored.
- An object that closes around the player does not count as "cell is not free". Only a changed game sends the player back to the start.

Data:
- The file has version 6, because 5 was taken by 0061; the database has version 5.
- The save also holds the movement of the player by a block, so that it goes on.
- A step in progress counts as done; "leave" and "enter" of the two cells start when the game goes on.
- `World.origin` remembers where the first upper left cell is. Places in a save count from it, so adding columns on the left moves nobody.
- An interrupted movement goes on unless the changed world blocks its next cell. Objects and the player do not stop it.
- Whether the game still exists is checked before and after writing, not in the same transaction.

## Rationale
The save must survive both closing the app at any moment and changes in the editor. When a page closes, answers of the database no longer arrive; a check inside the transaction lost the last second on reload.

## Alternatives
- Asking the player what to do with a save after a change of the game: a question nobody can answer.
- Recognising a resized world by its objects: fails for worlds without any.

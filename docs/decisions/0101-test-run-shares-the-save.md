# 0101 – The test run goes on with the save, bookmarks lead back

- **Status:** accepted
- **Date:** 2027-01-01

## Context
To test a world far from the flag, the owner had to walk there in every test run (0059). They play up to a point, extend the game and go on testing there.

## Decision
- Playing and test run share one progress per game, stored by itself. The test run uses the working copy, also with unsaved changes.
- "Merken" in the test run keeps the state as a bookmark. "Merkpunkte" lists them, to return to one or delete it.
- "Von vorn" begins at the flag. Since it replaces the real progress, an automatic bookmark is made before.
- Bookmarks are saves with `mark`, so they are exported and imported with the game.
- Replaces 0059.

## Rationale
Going on where one stopped needs no extra controls. A door once opened stays open, so testing needs a way back. An export is no such way: importing it also replaces the game.

## Alternatives
- "Hier testen" on any cell plus a dialog for items and properties: more to operate, and objects of other worlds stay at their beginning.
- A test flag per world: has to be set and moved.

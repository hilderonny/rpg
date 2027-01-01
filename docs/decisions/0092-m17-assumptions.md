# 0092 – Details found while building the touch buttons

- **Status:** assumption
- **Date:** 2027-01-01

## Context
Neither the owner nor the mockups settled these details.

## Decision
- As with the frame, the next button is chosen after a tile, so six clicks set all.
- While the buttons are edited the preview also takes the place of the colours and fonts, which belong to the dialogues.
- As soon as one direction has a tile, the cross has cells of 64 instead of 56 pixels and no middle: tiles then lie on whole pixels.
- The button of the bag shows its tile on the PC too. In the head line of the test run it stays a button of the editor.
- The example game uses the wooden buttons; blue ones lie beside them. Existing games keep the standard look and get no tileset.

## Rationale
The area behaves as the frame does, and nothing changes in existing games until the owner chooses a tile.

## Alternatives
- Adding the tileset "Tasten" to existing games: changes games of the owner unasked.

# 0071 – Details found while building dialogues

- **Status:** accepted
- **Date:** 2026-12-30
- **Note:** confirmed by the owner.

Note: where the player looks at the beginning is now set at the flag (0072).

## Context
Building M6b raised details that neither the plan nor 0069 names.

## Decision
Playing:
- An answer counts from 200 ms after the question appeared. Whoever closes texts quickly does not answer by accident.
- While a text or question is open the cross is hidden.
- The choice goes round: above the first answer comes the last one.
- Rules that run before the first picture, for placed objects with a value of their own, read the properties of the player character but do not set them.
- The player begins the game with the "Blickrichtung" of its character.

Editor:
- Deleting an answer asks only if blocks are lost with it.
- The view "Logik" of the player character is empty and says why; its properties are beside it.
- Deleting the last character empties the property of the blocks that mean the player; the dialog names their number.

Example game:
- The chest stands at the cliff, so the elder says "an der Klippe" instead of "am Zaun" as in the mockup. There is no fence.
- Without the promise to help the chest stays shut.

## Rationale
Nothing happens by accident, and the example shows question, memory and answer in a few steps.

## Alternatives
- Moving the choice with left and right too: A is the key for left and the name of the button.
- Drawing a fence: new tiles only for one sentence.

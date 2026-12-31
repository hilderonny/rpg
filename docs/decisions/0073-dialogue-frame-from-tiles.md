# 0073 – Each game has its own dialogue design, framed by its own tiles

- **Status:** accepted
- **Date:** 2026-12-31
- **Note:** the user chooses what stands in each line, see 0075.

## Context
The owner moved M11 before M7. Dialogues shall look different in each game (0034), and long texts shall not fill the screen.

## Decision
- A new area "Design" of the editor. The frame of dialogues consists of nine tiles of 16x16: corners, edges, middle. Edges and middle repeat.
- One frame per game, for dialogues and choices alike.
- Colour of the text and of the chosen answer come from the palette; one of two fonts.
- A dialogue shows at most two lines. A longer text is split; A, Space, Enter or a tap shows the next part, after the last one it closes. Answers appear with the last part.
- No name above dialogues: the text itself makes clear who speaks. This replaces that part of 0068.
- Letters do not appear one by one, there are no portraits.
- Cross, button A and "‹ Spiele" stay as they are.

## Rationale
Painting frames uses what the owner knows from tilesets. Letters one by one take too long for the owner.

## Alternatives
- Only colours and fonts: too little for a look of its own.
- A second frame for choices: more to set up, no wish for it.
- Freely placed windows: would have to fit phone and PC.

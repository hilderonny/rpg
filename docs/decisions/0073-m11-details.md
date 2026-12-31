# 0073 – Details of the dialogue design

- **Status:** assumption
- **Date:** 2026-12-31

## Context
Planning M11 left these details, which the mockups do not show.

## Decision
- Without any chosen tile the frame looks as before M11. Once one is chosen, empty fields are transparent.
- "Standardrahmen" empties all nine fields; colours and font stay.
- Each colour can also be "Standard", which is the one used before M11. Existing and new games begin with it.
- After choosing a tile the next field is chosen, so nine clicks make a frame. After the ninth the choice stays.
- Only world tilesets with tiles of 16x16 are offered. Frames are not animated.
- A tile is shown twice as large as painted, at every screen size.
- The dialogue is always as high as two lines, so it does not jump between parts.
- Text on the chosen answer is black or white, whichever is easier to read.
- Turning the phone splits the text anew; the part shown then contains the first word seen before.
- A reload while a text is open begins with its first part.
- The example game gets the wooden frame of the mockups, its tileset "Rahmen" also the blue one. Its texts name the speaker, as "Dorfälteste: …".

## Rationale
Nobody has to set anything up, and nothing changes in existing games but the two lines and the missing name.

## Alternatives
- Storing the part in the save: how a text is split depends on the device.

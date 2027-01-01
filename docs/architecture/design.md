# Design of dialogues and buttons

| File in `app/` | Content |
|---|---|
| `domain/design.js` | `Game.design`: frame, colours, font, buttons; what fits, what gets empty |
| `domain/pages.js` | splits a text into parts; the caller says what fits |
| `ui/speech-box.js` | text box and answers, for the game and the preview |
| `ui/touch-buttons.js` | cross, button A, button of the bag, for the game and the preview |
| `ui/design-editor.js` | area "Design" with preview |
| `ui/palette-grid.js` | the 64 colours, shared with the tileset editor |

## Text box
- `SpeechBox` owns the part shown, the chosen answer and `READING`. `GameView` calls `press`, `take` and `choose`, and `Play` hears only of the end, through `done`. So how a text is split never reaches the save.
- A text has at most one line break (`linesOf`, 0075). `pagesOf` treats it as a space at which a part can end.
- `fits` measures in `.probe`, an element with the width and font of the text. The box therefore stays in the page while closed; `away` hides it.
- `layout` splits anew after resizing, another font or frame. `seen` is the first character of the part last turned to; only turning changes it, so rotating a phone back and forth does not drift.
- `asks` is true on the last part of a question. Only then arrows choose and a tap beside the answers does nothing.

## Own frame
- Without any tile the panel of the app is the frame; `framed` switches the CSS. Colours and font apply to both.
- `FrameCanvas` draws whole tiles, `wrapAnswers` rounds the size of the answers up to them. `AROUND` in `speech-box.js` repeats the padding of `.framed .choice-box`: one tile on each side. A line of an answer is one tile high, so the answers fill the middle exactly (0078).

## Buttons (0091)
- `Design.buttons` has a tile or null for each of `BUTTONS`; their order is that in which the editor goes on after a tile.
- `GameView` owns the input: its listeners fall through to the root elements of `touch-buttons.js`.
- `.tiled` is a button with a tile, `.pad.own` a cross with at least one. Tiles are shown 3, 4 or 5 times as large as painted, so they lie on whole pixels.
- The editor has one list of fields for both parts; `hasButtons` decides whether `put` changes the frame or a button.

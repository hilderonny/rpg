# User manual

Static pages in `app/handbuch/`, published with the app, not in the offline copy (0095). `tests/unit/manual.test.mjs` guards list, titles, pictures and links.

| File | Content |
|---|---|
| `app/handbuch/seiten.js` | groups and pages in their order; draws the navigation and the button "Weiter" |
| `app/handbuch/stil.css` | look, copied in spirit from `app/ui/styles.css` |
| `app/handbuch/<page>.html` | the text |
| `app/handbuch/bilder/<page>-<n>.png` | pictures, made only by the script |
| `tools/manual.mjs` | starts server and browser, runs the pages, several at once |
| `tools/manual-pages.mjs` | the steps of each page; each `shoot()` makes the next picture |
| `tools/manual-reader.mjs` | what a reader can do: click, drag blocks, paint, play, check |

## Changing something
- After changing the interface: `node tools/manual.mjs <page> …` for the pages that show it, look at their pictures, read their text. A step that no longer works fails and leaves a picture of the screen in the temporary folder.
- The script proves only its own steps. Text and script must say the same, so change both.
- Red numbers in a picture match the steps of the list beside it. Places: `corner` (default), `left`, `right`, `above`, `below`, `inside`; choose one that hides no text.
- A new page: entry in `seiten.js`, HTML file, function in `manual-pages.mjs`, link in `index.html`.
- Playwright is no dependency; it is found if installed globally: `NODE_PATH=$(npm root -g)`.

## Traps
- Editors once opened stay hidden in the page: the reader looks only for visible parts, and for texts of the game only inside `.game`.
- On a slow computer the game runs slower than the clock. Wait for a text with `expectText`, not for a time.
- Pictures of the logic are taken in a higher window, because the panel scrolls.
